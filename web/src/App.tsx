import {
  createBrowserRouter,
  RouterProvider,
  useLocation,
  useRouteError,
  isRouteErrorResponse,
} from "react-router-dom";
import { useEffect } from "react";
import Layout from "./components/Layout";
import HomePage from "./pages/HomePage";
import ErrorPage from "./pages/ErrorPage";
import { loadArticle, loadBlog, loadHome } from "./lib/pageData";

function LegacyLink() {
  const location = useLocation();
  useEffect(() => {
    if (location.pathname === "/" && location.hash.startsWith("#post/")) {
      void router.navigate(`/blog/${location.hash.slice(6)}`, {
        replace: true,
      });
    }
  }, [location]);
  return null;
}

function Root() {
  return (
    <>
      <LegacyLink />
      <Layout />
    </>
  );
}
function MissingPage() {
  return <ErrorPage status={404} />;
}
function RouteError() {
  const error = useRouteError();
  return (
    <ErrorPage status={isRouteErrorResponse(error) ? error.status : 500} />
  );
}

const router = createBrowserRouter([
  {
    Component: Root,
    HydrateFallback: () => (
      <div className="page-loading" role="status">
        正在加载…
      </div>
    ),
    errorElement: <RouteError />,
    children: [
      { index: true, Component: HomePage, loader: loadHome },
      { path: "error", Component: ErrorPage },
      {
        path: "blog-admin",
        lazy: async () => ({ Component: (await import("./pages/BlogAdminPage")).default }),
      },
      {
        path: "about",
        lazy: async () => ({
          Component: (await import("./pages/AboutPage")).default,
        }),
      },
      {
        path: "blog",
        loader: loadBlog,
        lazy: async () => ({
          Component: (await import("./pages/BlogPage")).default,
        }),
      },
      {
        path: "blog/:slug",
        loader: loadArticle,
        lazy: async () => ({
          Component: (await import("./pages/ArticlePage")).default,
        }),
      },
      { path: "*", Component: MissingPage },
    ],
  },
]);

export default function App() {
  return <RouterProvider router={router} />;
}
