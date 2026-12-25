import 'package:flutter/foundation.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:flutter_riverpod/misc.dart' show NotifierProviderFamily;
import 'package:patient_app/src/api/app_error.dart';
import 'package:patient_app/src/app/account.dart';
import 'package:patient_app/src/app/app_gate.dart';
import 'package:patient_app/src/app/providers.dart';
import 'package:patient_app/src/app/sign_in.dart';
import 'package:patient_app/src/data/account/account_repository.dart';
import 'package:patient_app/src/data/account/phone_proof.dart';

/// What a number is proven for, by an account that is open.
enum ProofFor {
  /// The account moves to it.
  newPhone,

  /// The account's own number, before the account is deleted.
  deletion,
}

/// How a proof stands.
@immutable
class Proving {
  /// Nothing asked for yet.
  const new({
    this.phone,
    this.code,
    this.proof = ProofState.waiting,
    this.sentAt,
    this.trouble,
    this.troubleUntil,
    this.counter,
    this.used = false,
    this.moved = false,
  });

  /// The number.
  final String? phone;

  /// What to send from it.
  final PhoneCode? code;

  /// How it stands.
  final ProofState proof;

  /// When WhatsApp was opened to send it.
  final DateTime? sentAt;

  /// Why there is no code.
  final SignInTrouble? trouble;

  /// When to try again.
  final DateTime? troubleUntil;

  /// What reception is shown instead.
  final CounterCode? counter;

  /// Proven, and another account has the number.
  final bool used;

  /// The account has the number.
  final bool moved;

  /// Whether the number was given and its proof is under way.
  bool get begun => code != null || trouble != null;

  Proving _with({
    ProofState? proof,
    DateTime? sentAt,
    CounterCode? counter,
    bool? used,
    bool? moved,
  }) => Proving(
    phone: phone,
    code: code,
    proof: proof ?? this.proof,
    sentAt: sentAt ?? this.sentAt,
    counter: counter,
    used: used ?? this.used,
    moved: moved ?? this.moved,
  );
}

/// A proof for one of [ProofFor]; gone with its screen.
final NotifierProviderFamily<ProvingNotifier, Proving, ProofFor>
provingProvider = NotifierProvider.autoDispose
    .family<ProvingNotifier, Proving, ProofFor>(ProvingNotifier.new);

/// See [provingProvider].
class ProvingNotifier extends Notifier<Proving> {
  /// For [what].
  new(this.what);

  /// What it is for.
  final ProofFor what;

  AccountRepository get _repository => ref.read(accountRepositoryProvider);
  DateTime get _now => ref.read(nowProvider)();

  @override
  Proving build() => const Proving();

  /// Asks for a code to send from [phone]: a new number, or the account's
  /// own, which the server knows.
  Future<void> start(String? phone) async {
    try {
      final code = await switch (what) {
        ProofFor.newPhone => _repository.startPhoneChange(phone!),
        ProofFor.deletion => _repository.startDeletionProof(),
      };
      if (ref.mounted) state = Proving(phone: phone, code: code);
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

  void _trouble(String? phone, SignInTrouble trouble, [DateTime? until]) {
    if (!ref.mounted) return;
    state = Proving(phone: phone, trouble: trouble, troubleUntil: until);
  }

  /// Another code for the same number.
  Future<void> again() => start(state.phone);

  /// Back to before the code.
  void drop() => state = Proving(phone: state.phone);

  /// Back from reception to the code.
  void dropCounter() => state = state.code?.code.isEmpty ?? true
      ? const Proving()
      : state._with();

  /// Opens WhatsApp with the message written; false when the phone has none.
  Future<bool> openWhatsApp() async {
    final opened = await ref.read(phoneProvider).open(state.code!.whatsApp);
    if (opened && ref.mounted) {
      state = state._with(proof: ProofState.waiting, sentAt: _now);
    }
    return opened;
  }

  /// The account's own number at reception, which is not told what for.
  Future<void> toCounter() async {
    var code = state.code;
    final live =
        code != null &&
        code.expiresAt.isAfter(_now) &&
        state.proof != ProofState.expired;
    if (!live) code = await _repository.startDeletionProof(atReception: true);
    final counter = await _repository.claimDeletionProof(code.id);
    if (!ref.mounted) return;
    state = Proving(phone: state.phone, code: code, counter: counter);
  }

  /// Asks how it stands, while something is awaited.
  Future<void> check() async {
    final id = state.code?.id;
    final done =
        state.used ||
        state.moved ||
        state.proof == ProofState.expired ||
        (what == ProofFor.deletion && state.proof == ProofState.verified);
    if (id == null || done) return;
    try {
      switch (what) {
        case ProofFor.newPhone:
          final move = await _repository.phoneChange(id);
          if (_still(id)) await _take(move);
        case ProofFor.deletion:
          final proof = await _repository.deletionProof(id);
          if (_still(id)) _show(proof);
      }
    } on RefusedError catch (error) {
      if (!_still(id)) return;
      if (error.code == 'phone_in_use') {
        state = state._with(proof: ProofState.verified, used: true);
      } else if (error.status == 404 || error.status == 410) {
        state = state._with(proof: ProofState.expired);
      }
    } on AppError {
      // Asked again in a few seconds.
    }
  }

  bool _still(String id) => ref.mounted && state.code?.id == id;

  void _show(ProofState proof) =>
      state = state._with(proof: proof, counter: _counterAt(proof));

  /// Reception's code stays until its word, or its end.
  CounterCode? _counterAt(ProofState proof) => switch (proof) {
    ProofState.expired || ProofState.verified => null,
    _ => state.counter,
  };

  Future<void> _take(PhoneMove move) async {
    if (!move.moved) return _show(move.state);
    final phone = state.phone!;
    await ref.read(appGateProvider).store?.setMeta(ownPhoneName, phone);
    if (!ref.mounted) return;
    ref.invalidate(ownPhoneProvider);
    ref.read(accountProvider.notifier).refresh().ignore();
    state = state._with(proof: ProofState.verified, moved: true);
  }

  /// The number is theirs now: the other account loses it.
  Future<void> take() async {
    final id = state.code!.id;
    try {
      final move = await _repository.takePhone(id);
      if (_still(id)) await _take(move);
    } on RefusedError catch (error) {
      if (error.status != 404 && error.status != 410) rethrow;
      if (_still(id)) {
        state = state._with(proof: ProofState.expired, used: false);
      }
    }
  }

  /// The proof was not taken: too old, or used.
  void ended() => state = state._with(proof: ProofState.expired);
}
