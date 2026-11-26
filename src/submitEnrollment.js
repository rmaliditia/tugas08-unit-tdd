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

  const scope = `${studentId}:${term}`;
  const fingerprint = JSON.stringify({ studentId, classId, term });

  // CLUE 1: Cek apakah key sudah pernah dipakai lewat ports.idempotency.find(scope, idempotencyKey)
  const existing = ports.idempotency.find(scope, idempotencyKey);

  // CLUE 2: Jika existing ada, statusnya 'completed', DAN existing.fingerprint === fingerprint,
  // langsung kembalikan existing.result tanpa memesan kursi lagi
  if (
    existing &&
    existing.status === "completed" &&
    existing.fingerprint === fingerprint
  ) {
    return existing.result;
  }

  const claim = ports.idempotency.reserve(scope, idempotencyKey, fingerprint);
  const seatResult = ports.seat.tryReserve(classId);

  const saved = ports.enrollment.save({ studentId, classId, term });

  const result = { code: "OK", enrollmentId: saved.id };
  ports.idempotency.complete(claim.token, result);
  return result;
}
