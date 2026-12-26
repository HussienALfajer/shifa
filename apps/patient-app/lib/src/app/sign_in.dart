import 'dart:async';
import 'dart:convert';

import 'package:flutter/foundation.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:patient_app/src/api/app_error.dart';
import 'package:patient_app/src/app/account.dart';
import 'package:patient_app/src/app/app_gate.dart';
import 'package:patient_app/src/app/providers.dart';
import 'package:patient_app/src/app/routes.dart';
import 'package:patient_app/src/app/session.dart';
import 'package:patient_app/src/app/sign_in_step.dart';
import 'package:patient_app/src/app/start.dart';
import 'package:patient_app/src/data/account/account_repository.dart';
import 'package:patient_app/src/data/account/phone_proof.dart';
import 'package:patient_app/src/data/store/patient_store.dart';

export 'package:patient_app/src/app/sign_in_step.dart';

/// A sign-in under way.
@immutable
class SignInState {
  /// At [step].
  const new({
    this.step = SignInStep.phone,
    this.phone,
    this.code,
    this.proof = ProofState.waiting,
    this.sentAt,
    this.trouble,
    this.troubleUntil,
    this.counter,
    this.identity,
    this.opensAt,
    this.attemptsLeft,
    this.wrongYear = false,
    this.ofFamily = false,
  });

  /// Where.
  final SignInStep step;

  /// The number, «+963930000123».
  final String? phone;

  /// What to send from it.
  final PhoneCode? code;

  /// How its proof stands.
  final ProofState proof;

  /// When WhatsApp was opened to send it.
  final DateTime? sentAt;

  /// Why there is no code.
  final SignInTrouble? trouble;

  /// When to try again.
  final DateTime? troubleUntil;

  /// What reception is shown.
  final CounterCode? counter;

  /// Reception's word on the holder; while the account is
  /// [SignInStep.opening], how that stands.
  final IdentityCheck? identity;

  /// When the account opens here, in UTC.
  final DateTime? opensAt;

  /// Birth years left.
  final int? attemptsLeft;

  /// Whether the last year was wrong.
  final bool wrongYear;

  /// Whether anyone's birth year of the family is asked.
  final bool ofFamily;

  /// Whether the message should have come by [now].
  bool lateAt(DateTime now) =>
      sentAt != null && now.difference(sentAt!) >= SignIn.lateAfter;

  /// The same at another [step].
  SignInState at(
    SignInStep step, {
    ProofState? proof,
    DateTime? sentAt,
    CounterCode? counter,
    IdentityCheck? identity,
    DateTime? opensAt,
    int? attemptsLeft,
    bool wrongYear = false,
    bool? ofFamily,
  }) => SignInState(
    step: step,
    phone: phone,
    code: code,
    proof: proof ?? this.proof,
    sentAt: sentAt ?? this.sentAt,
    counter: counter ?? this.counter,
    identity: identity,
    opensAt: opensAt,
    attemptsLeft: attemptsLeft ?? this.attemptsLeft,
    wrongYear: wrongYear,
    ofFamily: ofFamily ?? this.ofFamily,
  );
}

/// The sign-in under way.
final signInProvider = NotifierProvider<SignIn, SignInState>(SignIn.new);

/// Proves the number and opens its account. What it needs to go on is kept,
/// because Android may stop the app while the patient is in WhatsApp.
class SignIn extends Notifier<SignInState> {
  /// A message takes seconds: after this it is said to be missing.
  static const lateAfter = Duration(minutes: 1);

  /// How often the server is asked while a day passes.
  static const _openingPeriod = Duration(minutes: 1);

  /// How long an account that opened stays there to be fetched.
  static const _openFor = Duration(days: 1);

  static const _keptName = 'sign_in';

  /// The privacy text agreed to on the way here.
  int? _agreed;

  /// A time that waits for the sign-in (a booking begun without an account).
  String? _holdId;

  /// When the server last said that the account does not open yet.
  DateTime? _askedAt;

  /// Whether a paper is shown after a wait that was refused.
  bool _refused = false;

  AccountRepository get _repository => ref.read(accountRepositoryProvider);
  DateTime get _now => ref.read(nowProvider)();
  PatientStore? get _store => ref.read(appGateProvider).store;

  @override
  SignInState build() {
    ref.watch(sessionsEndedProvider);
    _agreed = null;
    _holdId = null;
    return const SignInState();
  }

  /// The privacy text agreed to, before the number is asked.
  int? get agreed => _agreed;

  /// Agreed to the privacy text [version]: the number comes next.
  void agree(int version) {
    _agreed = version;
    state = const SignInState();
  }

  /// Starts over from the privacy text; [holdId] is a time kept for a booking
  /// meanwhile.
  void begin({String? holdId}) {
    _agreed = null;
    _holdId = holdId;
    state = const SignInState();
  }

  /// Goes on where the app was stopped; false when there is nothing to go on
  /// from.
  Future<bool> resume() async {
    if (state.step != SignInStep.phone || state.code != null) {
      return state.step != SignInStep.done;
    }
    try {
      final kept = await _store?.meta(_keptName);
      if (kept == null || kept.isEmpty || !ref.mounted) return false;
      final json = jsonDecode(kept) as Json;
      final code = PhoneCode.fromJson(json['code']! as Json);
      final opensAt = DateTime.tryParse('${json['opensAt']}');
      final until = opensAt?.add(_openFor) ?? code.expiresAt;
      if (!until.isAfter(_now)) return false;
      _agreed = json['agreed']! as int;
      if (opensAt != null) {
        _askedAt = null;
        state = SignInState(
          step: SignInStep.opening,
          phone: json['phone']! as String,
          code: code,
          identity: IdentityCheck.waiting,
          opensAt: opensAt,
        );
        return true;
      }
      _holdId = json['holdId'] as String?;
      if (_holdId != null) {
        ref.read(afterSignInProvider.notifier).goOnAt(Routes.book);
      }
      state = SignInState(
        step: SignInStep.code,
        phone: json['phone']! as String,
        code: code,
        sentAt: _now,
      );
      return true;
    } on Object {
      // Kept by another version, or the store just closed.
      return false;
    }
  }

  /// Asks for a code to send from [phone]. Throws `privacy_changed` when the
  /// text agreed to is no longer the one in force.
  Future<void> start(String phone) => _start(phone);

  Future<void> _start(String phone, {bool atReception = false}) async {
    try {
      final here = ref.read(phoneProvider);
      final code = await _repository.startSignIn(
        phone: phone,
        privacyVersion: _agreed ?? 0,
        holdId: _holdId,
        model: here.model,
        appVersion: here.appVersion,
        atReception: atReception,
      );
      if (!ref.mounted) return;
      state = SignInState(
        step: atReception ? state.step : SignInStep.code,
        phone: phone,
        code: code,
        // It holds nothing to send: the way back from reception is a new one.
        proof: atReception ? ProofState.expired : ProofState.waiting,
      );
      // Only a code to send is gone on with after a stop.
      if (!atReception) await _keep(code);
    } on TooManyError catch (error) {
      final wait = error.retryAfter;
      _trouble(
        phone,
        SignInTrouble.tooMany,
        error.until ?? (wait == null ? null : _now.add(wait)),
      );
    } on RefusedError catch (error) {
      if (error.code != 'verification_down') rethrow;
      _trouble(phone, SignInTrouble.down);
    }
  }

  void _trouble(String phone, SignInTrouble trouble, [DateTime? until]) {
    if (!ref.mounted) return;
    state = SignInState(
      step: SignInStep.code,
      phone: phone,
      trouble: trouble,
      troubleUntil: until,
    );
  }

  Future<void> _keep(PhoneCode code, {DateTime? opensAt}) async =>
      await _store?.setMeta(
        _keptName,
        jsonEncode({
          'phone': state.phone,
          'agreed': _agreed,
          // A time held for a booking is gone long before a day has passed.
          'holdId': opensAt == null ? _holdId : null,
          'code': code.toJson(),
          'opensAt': opensAt?.toIso8601String(),
        }),
      );

  /// Whatever was kept to go on with is over.
  Future<void> _forget() async {
    try {
      await _store?.setMeta(_keptName, '');
    } on Object {
      // The store just closed: what it holds is read as over anyway.
    }
  }

  /// A new code for the same number.
  Future<void> again() => start(state.phone!);

  /// Back to typing the number.
  void anotherPhone() => state = SignInState(phone: state.phone);

  /// Opens WhatsApp with the message written; false when the phone has none.
  Future<bool> openWhatsApp() async {
    final opened = await ref.read(phoneProvider).open(state.code!.whatsApp);
    if (opened && ref.mounted) {
      state = state.at(
        SignInStep.code,
        proof: ProofState.waiting,
        sentAt: _now,
      );
    }
    return opened;
  }

  /// A code for reception, for the number [phone] or the one typed before.
  Future<void> toCounter({String? phone}) async {
    final code = state.code;
    final live =
        code != null &&
        code.expiresAt.isAfter(_now) &&
        state.proof != ProofState.expired;
    if ((phone != null && phone != state.phone) || !live) {
      await _start(phone ?? state.phone!, atReception: true);
      if (state.trouble != null) return;
    }
    final counter = await _repository.claimPhone(state.code!.id);
    if (ref.mounted) state = state.at(SignInStep.counter, counter: counter);
  }

  /// Asks how the proof stands; the screen asks every few seconds while it
  /// waits, and at once when the app comes back from WhatsApp.
  Future<void> check() async {
    final asked = state;
    final id = asked.code?.id;
    if (id == null || !_waits(asked) || _isEarly(asked)) return;
    final SignInAnswer answer;
    try {
      answer = await _repository.signIn(id);
    } on OfflineError {
      return;
    } on RefusedError catch (error) {
      // Gone at the server (404, 410): as good as ended.
      if (error.status == 404 || error.status == 410) {
        if (ref.mounted && state.step == asked.step) {
          if (asked.step == SignInStep.opening) {
            await _notOpening(IdentityCheck.expired);
          } else {
            state = state.at(SignInStep.code, proof: ProofState.expired);
          }
        }
      }
      return;
    } on AppError {
      return;
    }
    if (ref.mounted && state.step == asked.step && state.code?.id == id) {
      await _take(answer);
    }
  }

  static bool _waits(SignInState state) => switch (state.step) {
    SignInStep.code =>
      state.trouble == null && state.proof != ProofState.expired,
    SignInStep.counter || SignInStep.identity => true,
    SignInStep.opening => state.identity == IdentityCheck.waiting,
    _ => false,
  };

  /// While a day passes the server is not asked every few seconds.
  bool _isEarly(SignInState state) {
    final (opensAt, last) = (state.opensAt, _askedAt);
    return state.step == SignInStep.opening &&
        opensAt != null &&
        last != null &&
        _now.isBefore(opensAt) &&
        _now.difference(last) < _openingPeriod;
  }

  /// Opens here at [opensAt]; kept, for the app may be closed until then.
  Future<void> _opening(DateTime? opensAt) async {
    _askedAt = _now;
    final before = state.opensAt;
    state = state.at(
      SignInStep.opening,
      identity: IdentityCheck.waiting,
      opensAt: opensAt,
    );
    if (opensAt != before) await _keep(state.code!, opensAt: opensAt);
  }

  Future<void> _notOpening(IdentityCheck because) async {
    state = state.at(SignInStep.opening, identity: because);
    await _forget();
  }

  Future<void> _take(SignInAnswer answer) async {
    final atCounter = state.step == SignInStep.counter;
    switch (answer.stage) {
      case SignInStage.waiting:
        await _opening(answer.opensAt);
      case SignInStage.stopped when answer.identity != null:
        state = state.at(SignInStep.identity, identity: answer.identity);
      case SignInStage.stopped:
        await _notOpening(IdentityCheck.stopped);
      case null when state.step == SignInStep.opening:
        await _notOpening(IdentityCheck.expired);
      case null when answer.proof == ProofState.verified:
      case null when atCounter:
        // Used elsewhere, or the code reception was shown is over.
        if (answer.proof == ProofState.waiting ||
            answer.proof == ProofState.hiddenNumber ||
            answer.proof == ProofState.wrongSender) {
          return;
        }
        state = state.at(SignInStep.code, proof: ProofState.expired);
      case null:
        state = state.at(SignInStep.code, proof: answer.proof);
      case SignInStage.birthYear when state.step == SignInStep.identity:
        state = state.at(SignInStep.identity, identity: answer.identity);
      case SignInStage.birthYear:
        state = state.at(
          answer.attemptsLeft == 0
              ? SignInStep.reception
              : SignInStep.birthYear,
          proof: answer.proof,
          attemptsLeft: answer.attemptsLeft,
          identity: answer.identity,
          ofFamily: answer.ofFamily,
        );
      case SignInStage.open || SignInStage.restore:
        await _opened(
          answer,
          then: atCounter ? SignInStep.confirmed : SignInStep.done,
        );
    }
  }

  Future<void> _opened(
    SignInAnswer answer, {
    SignInStep then = SignInStep.done,
  }) async {
    final token = answer.token;
    if (token == null) {
      // The answer that carried it was lost: the number is proven anew.
      state = state.at(SignInStep.code, proof: ProofState.expired);
      return;
    }
    final phone = state.phone!;
    final leaving = answer.stage == SignInStage.restore;
    // The screen that waits is left once the session is open, not before.
    await ref
        .read(appGateProvider.notifier)
        .openSession(token, leaving: leaving);
    final store = _store;
    try {
      await store?.setMeta(ownPhoneName, phone);
      await store?.setMeta(_keptName, '');
    } on Object {
      // The account is open all the same; the number is only shown masked.
    }
    if (!ref.mounted) return;
    ref.invalidate(ownPhoneProvider);
    state = leaving ? const SignInState(step: SignInStep.done) : state.at(then);
  }

  /// Reception confirmed the number and the patient has read it.
  void goOn() => state = const SignInState(step: SignInStep.done);

  /// Says the holder's birth [year].
  Future<void> sayBirthYear(int year) async {
    try {
      final answer = await _repository.sayBirthYear(state.code!.id, year);
      if (ref.mounted) await _take(answer);
    } on RefusedError catch (error) {
      if (error.code == 'proof_expired') return _ended();
      if (error.code != 'year_wrong') rethrow;
      final left = error.body['attemptsLeft'];
      state = state.at(
        left == 0 ? SignInStep.reception : SignInStep.birthYear,
        attemptsLeft: left is int ? left : null,
        wrongYear: true,
      );
    }
  }

  void _ended() => state = state.at(SignInStep.code, proof: ProofState.expired);

  /// Asks whether to start an empty account.
  void askNewNumber() => state = state.at(SignInStep.newNumber);

  /// Back to where the holder is asked for.
  void backToHolder() => state = _refused && state.step == SignInStep.identity
      ? state.at(SignInStep.opening, identity: IdentityCheck.stopped)
      : state.at(
          state.attemptsLeft == 0 ? SignInStep.reception : SignInStep.birthYear,
        );

  /// Starts an empty account on this number.
  Future<void> beginAnew() async {
    try {
      final answer = await _repository.beginAnew(state.code!.id);
      if (ref.mounted) await _take(answer);
    } on RefusedError catch (error) {
      if (error.code != 'proof_expired') rethrow;
      _ended();
    }
  }

  /// A code reception answers from an identity paper.
  Future<void> toIdentity() async {
    if (state.step != SignInStep.identity) {
      _refused = state.step == SignInStep.opening;
    }
    try {
      final counter = await _repository.claimIdentity(state.code!.id);
      if (!ref.mounted) return;
      state = state.at(
        SignInStep.identity,
        counter: counter,
        identity: IdentityCheck.waiting,
      );
    } on RefusedError catch (error) {
      if (error.code == 'proof_expired') return _ended();
      if (error.code != 'claim_stopped') rethrow;
      state = state.at(SignInStep.reception, identity: IdentityCheck.stopped);
    }
  }
}
