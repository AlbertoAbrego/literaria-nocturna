import { createBrowserRouter, Navigate } from "react-router";
import AppLayout from "@/shared/components/layout/AppLayout";
import BooksPage from "@/pages/BooksPage";
import BookDetailsPage from "@/pages/BookDetailsPage";
import CreateBookPage from "@/pages/CreateBookPage";
import EditBookPage from "@/pages/EditBookPage";
import LoginPage from "@/pages/LoginPage";
import RequireAuth from "@/features/auth/RequireAuth";

const router = createBrowserRouter([
  {
    path: "/",
    element: <AppLayout />,
    children: [
      {
        index: true,
        element: <Navigate to="/books" replace />,
      },
      {
        path: "books",
        element: <BooksPage />,
      },
      {
        // Administrator-only: unauthenticated visitors are redirected to the
        // login page by the supplementary frontend guard (the backend
        // authorization on POST /api/books remains the real control).
        path: "books/create",
        element: (
          <RequireAuth>
            <CreateBookPage />
          </RequireAuth>
        ),
      },
      {
        path: "books/:id/edit",
        element: (
          <RequireAuth>
            <EditBookPage />
          </RequireAuth>
        ),
      },
      {
        path: "books/:id",
        element: <BookDetailsPage />,
      },
      {
        path: "auth/login",
        element: <LoginPage />,
      },
    ],
  },
]);

export default router;
