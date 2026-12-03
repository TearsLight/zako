"""Create the blog database and tables. Run from the repository root.

Requires pg8000 (python -m pip install pg8000).
Reads BLOG_DATABASE_PASSWORD or the ignored .local/blog.properties file.
"""
import os
from pathlib import Path
import secrets

from pg8000.native import Connection

root = Path(__file__).resolve().parents[1]
local_file = root / ".local/blog.properties"
settings = {}
if local_file.exists():
    settings = dict(line.split("=", 1) for line in local_file.read_text(encoding="utf-8").splitlines()
                    if "=" in line and not line.startswith("#"))
password = (os.environ.get("BLOG_DATABASE_PASSWORD") or settings.get("blog.local.database-password")
            or settings.get("spring.datasource.password"))
if not password:
    raise SystemExit("Set BLOG_DATABASE_PASSWORD before initialization.")
host = os.environ.get("BLOG_DATABASE_HOST", "172.16.1.2")
port = int(os.environ.get("BLOG_DATABASE_PORT", "5432"))
user = os.environ.get("BLOG_DATABASE_USERNAME", "zako")
maintenance = os.environ.get("BLOG_MAINTENANCE_DATABASE", "zako")
connection = Connection(user=user, password=password, host=host, port=port, database=maintenance, timeout=10)
try:
    if not connection.run("SELECT 1 FROM pg_database WHERE datname = 'blog'"):
        try:
            connection.run('CREATE DATABASE blog ENCODING \'UTF8\' TEMPLATE template0')
            print("Created database blog.")
        except Exception as ex:
            if not connection.run("SELECT 1 FROM pg_database WHERE datname = 'blog'"):
                raise ex
    else:
        print("Database blog already exists; existing data preserved.")
finally:
    connection.close()

connection = Connection(user=user, password=password, host=host, port=port, database="blog", timeout=10)
try:
    connection.run("BEGIN")
    connection.run((root / "src/main/resources/db/blog.sql").read_text(encoding="utf-8"))
    connection.run("COMMIT")
    print("Initialized blog_posts and blog_images.")
finally:
    connection.close()

local_file.parent.mkdir(parents=True, exist_ok=True)
admin_key = settings.get("blog.local.admin-key") or settings.get("blog.admin-key") or secrets.token_urlsafe(32)
# Properties use backslash escaping; never print credentials.
escape = lambda value: value.replace("\\", "\\\\").replace("\n", "\\n").replace("\r", "\\r")
settings.update({
    "blog.local.database-url": f"jdbc:postgresql://{host}:{port}/blog",
    "blog.local.database-username": escape(user),
    "blog.local.database-password": escape(password),
    "blog.local.admin-key": escape(admin_key),
})
local_file.write_text(''.join(f'{key}={value}\n' for key, value in settings.items()), encoding="utf-8")
print("Saved connection settings and admin key to ignored .local/blog.properties.")
