import { test } from "node:test";
import assert from "node:assert/strict";
import { submitEnrollment } from "../src/submitEnrollment.js";

test("UT07 - Panjang key 15 ditolak dengan INVALID_KEY tanpa mutasi", () => {
  // CLUE 1: Buat string sepanjang 15 karakter, misalnya memakai 'a'.repeat(15)

  const keyPendek = "a".repeat(15);

  // CLUE 2: Panggil fungsi submitEnrollment dengan data contoh dari soal
  // (studentId: 'MHS001', classId: 'KLS001', term: '2026-GANJIL', idempotencyKey: keyPendek)
  const hasil = submitEnrollment(
    {
      studentId: "MHS001",
      classId: "KLS001",
      term: "2026-GANJIL",
      idempotencyKey: keyPendek,
    },
    {},
  );

  // CLUE 3: Gunakan assert.equal(...) untuk mengecek bahwa hasil.code bernilai 'INVALID_KEY'
  /* isi di sini */
  assert.equal(hasil?.code, "INVALID_KEY");
});
