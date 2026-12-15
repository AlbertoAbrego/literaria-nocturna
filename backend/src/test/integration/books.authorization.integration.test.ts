import { testRequest } from "../helpers/request";
import { seedBooks } from "../helpers/database";
import { createBookDto, createBookModel } from "../helpers/factories";
import { createAdminUser, loginAdmin, type AuthSession } from "../helpers/auth";

describe("Story 48 — Book Management Authorization", () => {
  describe("Unauthenticated requests (401)", () => {
    it("TC-48-001: POST /api/books without session returns 401", async () => {
      const res = await testRequest.post("/api/books").send(createBookDto());

      expect(res.status).toBe(401);
      expect(res.body).toMatchObject({
        message: "Unauthorized",
        code: "AUTHENTICATION_ERROR",
      });
    });

    it("TC-48-002: PATCH /api/books/:id without session returns 401", async () => {
      const [book] = await seedBooks([createBookModel()]);

      const res = await testRequest
        .patch(`/api/books/${book._id}`)
        .send(createBookDto({ title: "Updated" }));

      expect(res.status).toBe(401);
      expect(res.body).toMatchObject({
        message: "Unauthorized",
        code: "AUTHENTICATION_ERROR",
      });
    });

    it("TC-48-003: DELETE /api/books/:id without session returns 401", async () => {
      const [book] = await seedBooks([createBookModel()]);

      const res = await testRequest.delete(`/api/books/${book._id}`);

      expect(res.status).toBe(401);
      expect(res.body).toMatchObject({
        message: "Unauthorized",
        code: "AUTHENTICATION_ERROR",
      });
    });

    it("TC-48-004: unauthenticated write request does not reach business logic", async () => {
      const dto = createBookDto({ title: "Should Not Be Created" });
      await testRequest.post("/api/books").send(dto);

      const res = await testRequest.get("/api/books");
      expect(res.body.data).toHaveLength(0);
    });
  });

  describe("CSRF validation (403)", () => {
    let session: AuthSession;

    beforeEach(async () => {
      await createAdminUser();
      session = await loginAdmin();
    });

    it("TC-48-005: POST without CSRF token returns 403", async () => {
      const res = await testRequest
        .post("/api/books")
        .set("Cookie", session.cookie)
        .send(createBookDto());

      expect(res.status).toBe(403);
      expect(res.body).toMatchObject({
        message: "Forbidden",
        code: "AUTHENTICATION_ERROR",
      });
    });

    it("TC-48-006: PATCH without CSRF token returns 403", async () => {
      const [book] = await seedBooks([createBookModel()]);

      const res = await testRequest
        .patch(`/api/books/${book._id}`)
        .set("Cookie", session.cookie)
        .send(createBookDto({ title: "Updated" }));

      expect(res.status).toBe(403);
      expect(res.body).toMatchObject({
        message: "Forbidden",
        code: "AUTHENTICATION_ERROR",
      });
    });

    it("TC-48-007: DELETE without CSRF token returns 403", async () => {
      const [book] = await seedBooks([createBookModel()]);

      const res = await testRequest.delete(`/api/books/${book._id}`).set("Cookie", session.cookie);

      expect(res.status).toBe(403);
      expect(res.body).toMatchObject({
        message: "Forbidden",
        code: "AUTHENTICATION_ERROR",
      });
    });

    it("TC-48-008: POST with invalid CSRF token returns 403", async () => {
      const res = await testRequest
        .post("/api/books")
        .set("Cookie", session.cookie)
        .set("X-CSRF-TOKEN", "invalid-token-value")
        .send(createBookDto());

      expect(res.status).toBe(403);
      expect(res.body).toMatchObject({
        message: "Forbidden",
        code: "AUTHENTICATION_ERROR",
      });
    });

    it("TC-48-009: PATCH with invalid CSRF token returns 403", async () => {
      const [book] = await seedBooks([createBookModel()]);

      const res = await testRequest
        .patch(`/api/books/${book._id}`)
        .set("Cookie", session.cookie)
        .set("X-CSRF-TOKEN", "wrong-token")
        .send(createBookDto({ title: "Updated" }));

      expect(res.status).toBe(403);
      expect(res.body).toMatchObject({
        message: "Forbidden",
        code: "AUTHENTICATION_ERROR",
      });
    });

    it("TC-48-010: DELETE with invalid CSRF token returns 403", async () => {
      const [book] = await seedBooks([createBookModel()]);

      const res = await testRequest
        .delete(`/api/books/${book._id}`)
        .set("Cookie", session.cookie)
        .set("X-CSRF-TOKEN", "invalid");

      expect(res.status).toBe(403);
      expect(res.body).toMatchObject({
        message: "Forbidden",
        code: "AUTHENTICATION_ERROR",
      });
    });

    it("TC-48-011: empty CSRF token header returns 403", async () => {
      const res = await testRequest
        .post("/api/books")
        .set("Cookie", session.cookie)
        .set("X-CSRF-TOKEN", "")
        .send(createBookDto());

      expect(res.status).toBe(403);
    });
  });

  describe("Authorized administrator operations", () => {
    let session: AuthSession;

    beforeEach(async () => {
      await createAdminUser();
      session = await loginAdmin();
    });

    it("TC-48-012: admin can create a book with valid CSRF token", async () => {
      const dto = createBookDto();

      const res = await testRequest
        .post("/api/books")
        .set("Cookie", session.cookie)
        .set("X-CSRF-TOKEN", session.csrfToken)
        .send(dto);

      expect(res.status).toBe(201);
      expect(res.body).toMatchObject(dto);
      expect(res.body._id).toBeDefined();
    });

    it("TC-48-013: admin can update a book with valid CSRF token", async () => {
      const [book] = await seedBooks([createBookModel()]);

      const res = await testRequest
        .patch(`/api/books/${book._id}`)
        .set("Cookie", session.cookie)
        .set("X-CSRF-TOKEN", session.csrfToken)
        .send(createBookDto({ title: "Updated Title" }));

      expect(res.status).toBe(200);
      expect(res.body.title).toBe("Updated Title");
    });

    it("TC-48-014: admin can delete a book with valid CSRF token", async () => {
      const [book] = await seedBooks([createBookModel()]);

      const res = await testRequest
        .delete(`/api/books/${book._id}`)
        .set("Cookie", session.cookie)
        .set("X-CSRF-TOKEN", session.csrfToken);

      expect(res.status).toBe(204);
    });
  });

  describe("Public read access remains unaffected", () => {
    it("TC-48-015: GET /api/books remains public", async () => {
      await seedBooks([createBookModel()]);

      const res = await testRequest.get("/api/books");

      expect(res.status).toBe(200);
      expect(res.body.data).toHaveLength(1);
    });

    it("TC-48-016: GET /api/books/:id remains public", async () => {
      const [book] = await seedBooks([createBookModel()]);

      const res = await testRequest.get(`/api/books/${book._id}`);

      expect(res.status).toBe(200);
      expect(res.body.title).toBe(book.title);
    });

    it("TC-48-017: search by title remains public", async () => {
      await seedBooks([
        createBookModel({ title: "Dune", author: "Frank Herbert" }),
        createBookModel({ title: "El Principito", author: "Antoine" }),
      ]);

      const res = await testRequest.get("/api/books?title=dune");

      expect(res.status).toBe(200);
      expect(res.body.data).toHaveLength(1);
      expect(res.body.data[0].title).toBe("Dune");
    });

    it("TC-48-018: filtering by genre remains public", async () => {
      await seedBooks([
        createBookModel({ title: "Cujo", genre: "Horror" }),
        createBookModel({ title: "Dune", genre: "Science Fiction" }),
      ]);

      const res = await testRequest.get("/api/books?genre=Horror");

      expect(res.status).toBe(200);
      expect(res.body.data).toHaveLength(1);
      expect(res.body.data[0].title).toBe("Cujo");
    });

    it("TC-48-019: pagination remains public", async () => {
      await seedBooks([
        createBookModel({ title: "Book A" }),
        createBookModel({ title: "Book B" }),
        createBookModel({ title: "Book C" }),
      ]);

      const res = await testRequest.get("/api/books?page=1&limit=2");

      expect(res.status).toBe(200);
      expect(res.body.data).toHaveLength(2);
      expect(res.body.pagination).toEqual({
        page: 1,
        limit: 2,
        total: 3,
        totalPages: 2,
      });
    });

    it("TC-48-020: filtering by author remains public", async () => {
      await seedBooks([
        createBookModel({ title: "Dune", author: "Frank Herbert" }),
        createBookModel({ title: "El Principito", author: "Antoine de Saint-Exupéry" }),
      ]);

      const res = await testRequest.get("/api/books?author=herbert");

      expect(res.status).toBe(200);
      expect(res.body.data).toHaveLength(1);
      expect(res.body.data[0].author).toBe("Frank Herbert");
    });

    it("TC-48-021: empty listing remains public", async () => {
      const res = await testRequest.get("/api/books");

      expect(res.status).toBe(200);
      expect(res.body.data).toEqual([]);
    });
  });
});
