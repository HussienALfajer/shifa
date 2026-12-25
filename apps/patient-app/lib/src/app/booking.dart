import 'dart:async';
import 'dart:convert';

import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:patient_app/src/api/app_error.dart';
import 'package:patient_app/src/app/account.dart';
import 'package:patient_app/src/app/app_gate.dart';
import 'package:patient_app/src/app/appointment_changes.dart';
import 'package:patient_app/src/app/booking_state.dart';
import 'package:patient_app/src/app/doctors.dart';
import 'package:patient_app/src/app/family.dart';
import 'package:patient_app/src/app/providers.dart';
import 'package:patient_app/src/app/routes.dart';
import 'package:patient_app/src/app/session.dart';
import 'package:patient_app/src/app/sign_in.dart';
import 'package:patient_app/src/app/start.dart';
import 'package:patient_app/src/core/clinic_time.dart';
import 'package:patient_app/src/core/ids.dart';
import 'package:patient_app/src/data/booking/booking_repository.dart';
import 'package:patient_app/src/data/doctors/doctors_repository.dart';
import 'package:patient_app/src/data/doctors/free_time.dart';
import 'package:patient_app/src/data/doctors/pages.dart';
import 'package:patient_app/src/data/store/patient_store.dart';

export 'package:patient_app/src/app/booking_state.dart';

/// Holding a time and booking it.
final bookingRepositoryProvider = Provider<BookingRepository>(
  (ref) => BookingRepository(ref.watch(shifaApiProvider).core),
);

/// Whom the next booking is for, when «احجز له» was pressed; null for a
/// choice.
final bookForProvider = NotifierProvider<BookFor, String?>(BookFor.new);

/// See [bookForProvider].
class BookFor extends Notifier<String?> {
  @override
  String? build() {
    ref.watch(sessionProvider);
    return null;
  }

  /// The person [id], from now on.
  void person(String? id) {
    if (ref.mounted) state = id;
  }
}

/// The booking under way.
final bookingProvider = NotifierProvider<Booking, BookingState>(Booking.new);

/// Books one step at a time, by A-11a's rules: the time is held first and
/// booked last.
class Booking extends Notifier<BookingState> {
  static const _keptName = 'booking';

  /// How long a hold lasts when the phone's clock does not agree with the
  /// server's, and the most it can last.
  static const _holdFor = Duration(minutes: 5);
  static const _holdAtMost = Duration(minutes: 15);

  /// Of the booking; the same across every retry, so that it is booked once.
  String _id = newId();

  BookingRepository get _repository => ref.read(bookingRepositoryProvider);
  DoctorsRepository get _doctors => ref.read(doctorsRepositoryProvider);
  DateTime get _now => ref.read(nowProvider)();
  PatientStore? get _store => ref.read(appGateProvider).store;
  bool get _signedIn => ref.read(sessionProvider) == SessionState.open;

  @override
  BookingState build() {
    ref.watch(sessionsEndedProvider);
    ref.listen(sessionProvider, (_, session) {
      if (session == SessionState.open && state.step == BookStep.signIn) {
        state = state.but(step: BookStep.who, personId: _whom);
      }
    });
    return const BookingState();
  }

  String? get _whom => ref.read(bookForProvider);

  /// Starts at the doctor of [page]; [pick] was tapped there and is held at
  /// once, for the first kind of visit it has room for.
  Future<void> begin(DoctorPage page, {Pick? pick}) async {
    final at = doctorAt(page);
    final types = await _doctors.types(at);
    // Before it is held: this phone's own hold hides the time.
    final fitting = pick == null ? null : await _fitting(at, types, pick);
    if (!ref.mounted) return;
    _id = newId();
    final first = fitting == null
        ? types.firstOrNull
        : types.where((type) => fitting.contains(type.id)).firstOrNull;
    state = BookingState(
      step: BookStep.type,
      page: page,
      types: types,
      fitting: fitting,
      typeId: (first ?? types.firstOrNull)?.id,
      pick: first == null ? null : pick,
      personId: _whom,
    );
    if (pick == null || types.isEmpty) return;
    if (first == null) {
      state = state.but(step: BookStep.time, stop: const TakenStop([]));
      return;
    }
    await _hold(pick, then: BookStep.type);
  }

  Future<Set<String>> _fitting(
    DoctorAt at,
    List<VisitType> types,
    Pick pick,
  ) async {
    final from = switch (pick.shift) {
      null => pick.at!,
      final shift => clinicDayOf(shift.date),
    };
    bool has(FreeDay day) =>
        day.times.contains(pick.at) ||
        day.numbers.any((queue) => queue.shift == pick.shift && !queue.full);
    final free = await Future.wait([
      for (final type in types)
        _doctors.freeTime(at, typeId: type.id, from: from, days: 1),
    ]);
    return {
      for (final (i, one) in free.indexed)
        if (one.days.any(has)) types[i].id,
    };
  }

  /// Another kind of visit.
  void chooseType(String id) => state = state.but(typeId: id);

  /// Another time or number; held once the patient goes on.
  void choose(Pick pick) => state = state.but(pick: pick);

  /// For whom.
  void choosePerson(String id) => state = state.but(personId: id);

  /// From the kind of visit on: to the time, or past it when one that fits
  /// was tapped before.
  Future<void> typeChosen() async {
    final pick = state.pick;
    if (state.fitting == null || !state.fits || pick == null) {
      state = state.but(step: BookStep.time);
      return;
    }
    await _hold(pick);
  }

  /// From the time on.
  Future<void> timeChosen() => _hold(state.pick!);

  BookStep get _afterTime => _signedIn ? BookStep.who : BookStep.signIn;

  String? _heldType;
  Pick? _heldPick;

  Future<void> _hold(Pick pick, {BookStep? then}) async {
    final next = then ?? _afterTime;
    final typeId = state.typeId!;
    final held = state.hold;
    if (held != null && _heldType == typeId && identical(_heldPick, pick)) {
      state = state.but(step: next);
      return;
    }
    try {
      final hold = await _repository.hold(state.at, typeId, pick);
      if (!ref.mounted) return;
      _heldType = typeId;
      _heldPick = pick;
      state = state.but(
        step: next,
        pick: pick,
        hold: hold,
        endsAt: _endOf(hold),
      );
    } on RefusedError catch (error) {
      _refused(error, or: error);
    }
  }

  DateTime _endOf(HeldTime hold) {
    final left = hold.until.difference(_now);
    final told = left > Duration.zero && left <= _holdAtMost;
    return _now.add(told ? left : _holdFor);
  }

  /// Stops for what the server says; throws [or] when it is nothing of ours.
  void _refused(RefusedError error, {required Object or}) {
    final stop = BookStop.of(error);
    if (stop == null) {
      Error.throwWithStackTrace(or, StackTrace.current);
    }
    if (!ref.mounted) return;
    if (stop is TakenStop || stop is BusyStop) {
      _readTimesAgain();
      state = state.but(step: BookStep.time, stop: stop, free: true);
    } else {
      state = state.but(stop: stop, free: stop is OverStop);
    }
  }

  void _readTimesAgain() {
    if (state.typeId case final typeId? when state.page != null) {
      ref.invalidate(freeDaysProvider((at: state.at, typeId: typeId)));
    }
  }

  /// Back to choosing a time, as when a day or a time does not suit.
  void otherTime() {
    _readTimesAgain();
    state = state.but(step: BookStep.time, free: true);
  }

  /// The minutes are over: asks whether the time is still free.
  Future<void> over() async {
    final hold = state.hold;
    if (hold == null || state.step == BookStep.sending) return;
    HeldTime? now;
    try {
      now = await _repository.held(hold.id);
    } on AppError {
      // Not known: it is chosen again.
    }
    if (!ref.mounted || state.hold != hold) return;
    if (now != null && now.held) {
      state = state.but(hold: now, endsAt: _endOf(now));
      return;
    }
    final pick = state.pick;
    final free =
        now?.nearest.any(
          (next) => pick?.at == null
              ? next.kind == NearestKind.number && next.queue == pick?.shift
              : next.kind == NearestKind.slot && next.at == pick?.at,
        ) ??
        false;
    state = state.but(stop: OverStop(stillFree: free), free: true);
  }

  /// Holds the same time once more and goes on where the patient was.
  Future<void> holdAgain() => _hold(state.pick!, then: state.step);

  /// «أحتاج وقتًا أكثر».
  Future<void> extend() async {
    try {
      final hold = await _repository.extend(state.hold!.id);
      if (!ref.mounted) return;
      state = state.but(hold: hold, endsAt: _endOf(hold));
    } on RefusedError catch (error) {
      if (error.code != 'hold_ended') rethrow;
      state = state.but(
        hold: HeldTime(
          id: state.hold!.id,
          until: state.hold!.until,
          extendable: false,
          held: true,
        ),
      );
    }
  }

  /// To the review of what is about to be booked.
  Future<void> personChosen() async {
    try {
      final review = await _repository.review(
        holdId: state.hold!.id,
        personId: state.personId!,
      );
      if (ref.mounted) {
        state = state.but(step: BookStep.review, review: review);
      }
    } on RefusedError catch (error) {
      await _refusedHeld(error);
    }
  }

  /// As [_refused]; a hold the server does not know any more is over.
  Future<void> _refusedHeld(RefusedError error) async =>
      error.status == 404 ? await over() : _refused(error, or: error);

  /// Books it, or first asks whether the clinic may see the health answers.
  Future<void> confirm() async {
    if (!(state.review?.askShareHealth ?? false)) {
      await _book(null);
      return;
    }
    final said = await _repository.healthOf(state.personId!);
    if (ref.mounted) state = state.but(step: BookStep.share, said: said);
  }

  /// Books it with the health answers, or without them.
  Future<void> confirmSharing({required bool share}) => _book(share);

  bool? _share;

  /// The same once more, as after the privacy text was agreed to.
  Future<void> again() => _book(_share);

  Future<void> _book(bool? share) async {
    _share = share;
    final from = state.step;
    final hold = state.hold!;
    final holder = ref.read(familyProvider).value?.holder;
    final account = ref.read(accountProvider).value;
    state = state.but(step: BookStep.sending);
    try {
      final booked = await _repository.book(
        id: _id,
        holdId: hold.id,
        personId: state.personId!,
        booker: holder == null || holder.id == state.personId
            ? null
            : holder.name.full,
        privacyVersion: account?.agreed ?? account?.current ?? 1,
        shareHealth: share,
      );
      if (!ref.mounted) return;
      state = state.but(step: BookStep.done, booked: booked, free: true);
      ref.read(bookForProvider.notifier).person(null);
      // «مواعيدي» and «الرئيسية» show it.
      ref.read(appointmentChangesProvider).readAgain();
      await _forget();
    } on Object catch (thrown) {
      // The screen that asked is gone by now, so all is told through the
      // state.
      final error = AppError.from(thrown);
      if (!ref.mounted) return;
      state = state.but(step: from);
      switch (error) {
        case RefusedError(code: 'privacy_changed'):
          state = state.but(stop: const PrivacyStop());
        case RefusedError(status: 404):
          await over();
        case RefusedError() when BookStop.of(error) != null:
          _refused(error, or: error);
        case OfflineError(:final unsent):
          state = state.but(stop: FailedStop(unsent: unsent));
        default:
          state = state.but(stop: const FailedStop());
      }
    }
  }

  /// One step back; false when that leaves the booking.
  bool back() {
    final to = switch (state.step) {
      BookStep.share => BookStep.review,
      BookStep.review => BookStep.who,
      BookStep.who || BookStep.signIn =>
        state.fitting == null || !state.fits ? BookStep.time : BookStep.type,
      BookStep.time => BookStep.type,
      _ => null,
    };
    if (to == null) return false;
    state = state.but(step: to);
    return true;
  }

  /// Leaves the booking, and the time to others.
  Future<void> leave() async {
    final hold = state.hold;
    state = const BookingState();
    await _forget();
    if (hold == null) return;
    try {
      await _repository.release(hold.id);
    } on AppError {
      // It ends by itself.
    }
  }

  /// To the sign-in, with what was chosen kept: Android may stop the app
  /// while the patient is in WhatsApp.
  Future<void> toSignIn() async {
    final BookingState(:at, :typeId, :pick, :hold, :endsAt) = state;
    ref.read(signInProvider.notifier).begin(holdId: hold!.id);
    ref.read(afterSignInProvider.notifier).goOnAt(Routes.book);
    await _store?.setMeta(
      _keptName,
      jsonEncode({
        'address': at.address,
        'slug': at.slug,
        'branch': at.branch,
        'typeId': typeId,
        'at': pick?.at?.toIso8601String(),
        'date': pick?.shift?.date,
        'shiftId': pick?.shift?.shiftId,
        'number': pick?.number,
        'expectedAt': pick?.expectedAt?.toIso8601String(),
        'holdId': hold.id,
        'endsAt': endsAt!.toUtc().toIso8601String(),
      }),
    );
  }

  Future<void> _forget() async => await _store?.setMeta(_keptName, '');

  /// Goes on with a booking that waited for the sign-in after the app was
  /// stopped.
  Future<void> resume() async {
    if (state.step != BookStep.none || state.lost) return;
    final kept = await _store?.meta(_keptName);
    if (!ref.mounted) return;
    if (kept == null || kept.isEmpty) {
      state = const BookingState(lost: true);
      return;
    }
    try {
      final json = jsonDecode(kept) as Json;
      DateTime? time(String name) => switch (json[name]) {
        final String at => DateTime.parse(at),
        _ => null,
      };
      final at = (
        address: json['address']! as String,
        slug: json['slug']! as String,
        branch: json['branch'] as String?,
      );
      final date = json['date'] as String?;
      final (page, types, hold) = await (
        _doctors.doctor(at),
        _doctors.types(at),
        _repository.held(json['holdId']! as String),
      ).wait;
      if (!ref.mounted) return;
      final pick = date == null
          ? Pick.time(time('at')!)
          : Pick.number(
              QueueShift(date, json['shiftId']! as String),
              number: json['number'] as int?,
              expectedAt: time('expectedAt'),
            );
      _heldType = json['typeId'] as String?;
      _heldPick = pick;
      final waiting = BookingState(
        step: _afterTime,
        page: page,
        types: types,
        typeId: _heldType,
        pick: pick,
        hold: hold,
        endsAt: _endOf(hold),
      );
      state = waiting;
      if (!hold.held) await over();
    } on Object {
      if (ref.mounted) state = const BookingState(lost: true);
    }
  }
}
