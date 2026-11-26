export function submitEnrollment(
  { studentId, classId, term, idempotencyKey },
  ports,
) {
  if (
    typeof idempotencyKey !== "string" ||
    idempotencyKey.length < 16 ||
    idempotencyKey.length > 64
  ) {
    return { code: "INVALID_KEY" };
  }

  // CLUE 1: Buat variabel scope (gabungan studentId dan term) dan fingerprint (JSON.stringify({ studentId, classId, term }))
  const scope = `${studentId}:${term}`;
  const fingerprint = JSON.stringify({ studentId, classId, term });

  const claim = ports.idempotency.reserve(scope, idempotencyKey, fingerprint);
  const seatResult = ports.seat.tryReserve(classId);

  // CLUE 2: Panggil ports.enrollment.save({ studentId, classId, term }) dan simpan ke variabel saved
  const saved = ports.enrollment.save({ studentId, classId, term });

  // CLUE 3: Buat objek result = { code: 'OK', enrollmentId: saved.id },
  // lalu panggil ports.idempotency.complete(claim.token, result), dan return result
  const result = { code: "OK", enrollmentId: saved.id };
  ports.idempotency.complete(claim.token, result);
  return result;
}
