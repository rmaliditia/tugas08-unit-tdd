export function submitEnrollment(
  { studentId, classId, term, idempotencyKey },
  ports,
) {
  // CLUE: Cek apakah idempotencyKey bukan string, ATAU panjangnya (.length) kurang dari 16, ATAU lebih dari 64
  if (
    typeof idempotencyKey !== "string" ||
    idempotencyKey.length < 16 ||
    idempotencyKey.length > 64 /* isi kondisi panjang < 16 atau > 64 di sini */
  ) {
    return { code: "INVALID_KEY" };
  }
}
