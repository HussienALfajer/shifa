/// A change the patient made that the clinic has not received yet, such as a
/// cancellation made without a connection («بانتظار الاتصال»).
class PendingWrite {
  /// The write [commandId].
  const new({
    required this.commandId,
    required this.part,
    required this.kind,
    required this.body,
    required this.createdAt,
    required this.sendAfter,
    this.mayHaveArrived = false,
    this.refused,
  });

  /// Made on the phone once and sent with every attempt: the server answers a
  /// command it has already seen with its first answer, so it happens once.
  final String commandId;

  /// The path of the part it belongs to; erased with it.
  final String part;

  /// Which handler sends it, such as `appointment.cancel`.
  final String kind;

  /// What is sent.
  final Map<String, Object?> body;

  /// When the patient asked for it.
  final DateTime createdAt;

  /// Not sent before this: the time in which it can be taken back.
  final DateTime sendAfter;

  /// Sent at least once without learning what came of it: it can no longer be
  /// taken back here, because the clinic may have it.
  final bool mayHaveArrived;

  /// The server's code when it said no; kept until the patient has read it.
  final String? refused;

  /// Whether it still has to be sent.
  bool get waiting => refused == null;
}
