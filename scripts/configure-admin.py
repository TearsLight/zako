"""Provision local blog-admin credentials without writing secrets to the repository."""
from pathlib import Path
import hashlib
import os
import secrets

root = Path(__file__).resolve().parents[1]
directory = root / '.local'
directory.mkdir(exist_ok=True)
config = directory / 'blog.properties'
text = config.read_text(encoding='utf-8') if config.exists() else ''
if 'blog.local.admin-password-hash=' in text:
    print('Admin already configured. Existing credentials preserved.')
else:
    username = os.environ.get('BLOG_SETUP_USERNAME', 'admin')
    password = os.environ.get('BLOG_SETUP_PASSWORD') or secrets.token_urlsafe(20)
    if len(password) < 12:
        raise SystemExit('Use a password of at least 12 characters.')
    salt = secrets.token_bytes(16)
    iterations = 310000
    digest = hashlib.pbkdf2_hmac('sha256', password.encode(), salt, iterations)
    config.write_text(text.rstrip() + '\n' + f'blog.local.admin-username={username}\n'
                      f'blog.local.admin-password-hash={iterations}:{salt.hex()}:{digest.hex()}\n', encoding='utf-8')
    (directory / 'admin-credentials.txt').write_text(f'Username: {username}\nPassword: {password}\n', encoding='utf-8')
    print('Admin configured. Credentials saved to ignored .local/admin-credentials.txt.')
