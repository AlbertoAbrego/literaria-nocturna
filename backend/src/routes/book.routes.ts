import { Router } from "express";
import {
  createBook,
  deleteBook,
  getAllBooks,
  getBookById,
  updateBook,
} from "../controllers/book.controller";
import { requireAuth, requireRole } from "../middleware/auth.middleware";
import { csrfTokenValidation } from "../middleware/csrf.middleware";

const router = Router();

router.post("/", requireAuth, requireRole("admin"), csrfTokenValidation, createBook);
router.get("/", getAllBooks);
router.get("/:id", getBookById);
router.patch("/:id", requireAuth, requireRole("admin"), csrfTokenValidation, updateBook);
router.delete("/:id", requireAuth, requireRole("admin"), csrfTokenValidation, deleteBook);

export default router;
