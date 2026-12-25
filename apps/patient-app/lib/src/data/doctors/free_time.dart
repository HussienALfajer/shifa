import 'package:api_client_dart/api_client_dart.dart' as api;
import 'package:flutter/foundation.dart';
import 'package:patient_app/src/core/clinic_time.dart';

/// What the nearest free thing is.
enum NearestKind {
  /// A time.
  slot,

  /// A number in a day's queue.
  number,

  /// Today's numbers are all taken.
  full,

  /// Nothing for as long as the clinic books ahead.
  none,
}

/// The same from an error's own JSON.
Nearest nearestOf(Map<String, Object?> json) =>
    Nearest.of(api.NextFree.fromJson(json));

/// The first time or number a doctor still has.
@immutable
class Nearest {
  /// Of [kind].
  const new({
    required this.kind,
    this.at,
    this.number,
    this.queue,
    this.searchedUntil,
  });

  /// From the server's model.
  factory of(api.NextFree next) {
    final date = next.date;
    final shift = next.shiftId;
    return Nearest(
      kind: switch (next.kind) {
        api.NextFreeKind.slot => NearestKind.slot,
        api.NextFreeKind.queue => NearestKind.number,
        api.NextFreeKind.full => NearestKind.full,
        _ => NearestKind.none,
      },
      at: next.startsAt ?? next.expectedAt ?? next.opensAt,
      number: next.nextNumber,
      queue: date == null || shift == null ? null : QueueShift(date, shift),
      searchedUntil: switch (next.searchedUntil) {
        null => null,
        final day => clinicDayOf(day),
      },
    );
  }

  /// What it is.
  final NearestKind kind;

  /// The time, a number's expected time, or when the next queue opens.
  final DateTime? at;

  /// The number a booking would take.
  final int? number;

  /// Which queue the number is of.
  final QueueShift? queue;

  /// The last day looked at when there is nothing.
  final DateTime? searchedUntil;

  /// Sorts the nearest first; nothing free comes last.
  static int compare(Nearest? a, Nearest? b) {
    int rank(Nearest? next) => switch (next?.kind) {
      NearestKind.slot || NearestKind.number => 0,
      NearestKind.full => 1,
      NearestKind.none => 2,
      null => 3,
    };
    final byKind = rank(a).compareTo(rank(b));
    if (byKind != 0) return byKind;
    final (at, other) = (a?.at, b?.at);
    return at == null || other == null ? 0 : at.compareTo(other);
  }
}

/// One shift of a doctor who sees patients by number: its day and its start,
/// as the server names it.
@immutable
class QueueShift {
  /// On [date] («2026-12-24») from [shiftId] («09:00»).
  const new(this.date, this.shiftId);

  /// The day.
  final String date;

  /// The shift.
  final String shiftId;

  @override
  bool operator ==(Object other) =>
      other is QueueShift && other.date == date && other.shiftId == shiftId;

  @override
  int get hashCode => Object.hash(date, shiftId);
}

/// The next number of a [shift], or that none is left.
@immutable
class FreeNumber {
  /// In [shift].
  const new({
    required this.shift,
    required this.full,
    this.now,
    this.number,
    this.expectedAt,
    this.opensAt,
  });

  /// From the server's model.
  factory of(api.PublicQueue queue) => FreeNumber(
    shift: QueueShift(queue.date, queue.shiftId),
    full: queue.full != null || queue.nextNumber == null,
    now: queue.now,
    number: queue.nextNumber,
    expectedAt: queue.expectedAt,
    opensAt: queue.full?.opensAt,
  );

  /// Whose number.
  final QueueShift shift;

  /// Whether every number is taken.
  final bool full;

  /// The number in the room now; null before the first.
  final int? now;

  /// The one a booking takes.
  final int? number;

  /// About when it is called.
  final DateTime? expectedAt;

  /// When the next queue opens, once this one is [full].
  final DateTime? opensAt;
}

/// One day of a doctor's free time.
@immutable
class FreeDay {
  /// The clinics' day that starts at [start].
  const new({
    required this.start,
    required this.times,
    required this.numbers,
    required this.closed,
  });

  /// From the server's model.
  factory of(api.PublicFreeDay day) => FreeDay(
    start: clinicDayOf(day.date),
    times: day.times,
    numbers: [for (final queue in day.queues) FreeNumber.of(queue)],
    closed: day.closed,
  );

  /// Its first moment on the clinics' clock, in UTC.
  final DateTime start;

  /// Times to book.
  final List<DateTime> times;

  /// Queues to take a number in.
  final List<FreeNumber> numbers;

  /// The doctor does not work there that day.
  final bool closed;

  /// Whether anything can be booked.
  bool get open => times.isNotEmpty || numbers.any((queue) => !queue.full);

  /// The day without its numbers.
  FreeDay get onlyTimes =>
      FreeDay(start: start, times: times, numbers: const [], closed: closed);
}
