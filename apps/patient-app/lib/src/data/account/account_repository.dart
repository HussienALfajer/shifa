import 'package:api_client_dart/api_client_dart.dart' as api;
import 'package:flutter/foundation.dart';
import 'package:patient_app/src/api/answers.dart';
import 'package:patient_app/src/core/ids.dart';
import 'package:patient_app/src/data/account/phone_proof.dart';
import 'package:patient_app/src/data/store/patient_store.dart';

/// What comes after a phone is proven.
enum SignInStage {
  /// The account is open here.
  open,

  /// The account exists: its holder's birth year first.
  birthYear,

  /// It is open and being deleted.
  restore,

  /// Reception alone confirmed the number of an account that is there: it
  /// opens a day later.
  waiting,

  /// That account was used elsewhere meanwhile: it does not open here.
  stopped,
}

/// How reception's word on the holder's identity stands.
enum IdentityCheck {
  /// Its code waits.
  waiting,

  /// Its code ended.
  expired,

  /// Three names and years did not agree: not before tomorrow.
  stopped,
}

/// How a sign-in stands.
@immutable
class SignInAnswer {
  /// The proof is [proof].
  const new({
    required this.proof,
    this.stage,
    this.ofFamily = false,
    this.attemptsLeft,
    this.identity,
    this.opensAt,
    this.token,
  });

  /// From the server's model.
  factory of(api.PatientSignIn read) => SignInAnswer(
    proof: ProofState.of(read.state),
    stage: switch (read.next) {
      api.SignInNext.open => SignInStage.open,
      api.SignInNext.birthYear => SignInStage.birthYear,
      api.SignInNext.restore => SignInStage.restore,
      api.SignInNext.waiting => SignInStage.waiting,
      api.SignInNext.stopped => SignInStage.stopped,
      null => null,
    },
    ofFamily: read.birthYearOf == api.BirthYearOf.family,
    attemptsLeft: read.attemptsLeft,
    identity: switch (read.identity) {
      api.SignInIdentity.waiting => IdentityCheck.waiting,
      api.SignInIdentity.expired => IdentityCheck.expired,
      api.SignInIdentity.stopped => IdentityCheck.stopped,
      null => null,
    },
    opensAt: read.opensAt?.toUtc(),
    token: read.token,
  );

  /// How the proof stands.
  final ProofState proof;

  /// What comes next; null until the phone is proven.
  final SignInStage? stage;

  /// Whether the birth year of anyone of the family opens it: an account
  /// from the web whose holder never said who they are.
  final bool ofFamily;

  /// Birth years left; 0 when only reception opens the account.
  final int? attemptsLeft;

  /// Reception's word, once it was asked for.
  final IdentityCheck? identity;

  /// When an account that waits opens here, in UTC.
  final DateTime? opensAt;

  /// The session, once.
  final String? token;
}

/// How the move of an older account to this number stands.
enum RecoveryState {
  /// For reception's word, or for the day after it.
  waiting,

  /// The code ended.
  expired,

  /// Three names and years did not agree.
  stopped,

  /// The older account is here.
  done,
}

/// What deleting the account would meet. `inOneClinic`: only what is booked at
/// the clinic that confirmed this phone; the others stay.
typedef DeletionPlan = ({
  int upcoming,
  int cancellable,
  int days,
  bool inOneClinic,
});

/// How the change of the account's number stands: `phoneMasked` is what the
/// account has once it `moved`.
typedef PhoneMove = ({ProofState state, bool moved, String? phoneMasked});

/// The account: opening it, its number, its privacy text and its end.
class AccountRepository {
  /// Asks [_api].
  const new(this._api);

  final api.CoreClient _api;

  /// A code to send from [phone]. Agrees to the privacy text [privacyVersion];
  /// [holdId] is a time that waits meanwhile. One to prove [atReception] has
  /// no code: it is had also while our WhatsApp is off.
  Future<PhoneCode> startSignIn({
    required String phone,
    required int privacyVersion,
    required String model,
    required String appVersion,
    String? holdId,
    bool atReception = false,
  }) async => PhoneCode.of(
    await answerOf(
      _api.patientSignInStart(
        body: api.PatientSignInRequest(
          phone: phone,
          privacyVersion: privacyVersion,
          holdId: holdId,
          client: 'app',
          way: atReception ? api.ProofWay.reception : null,
          device: api.SignInDevice(model: model, appVersion: appVersion),
        ),
      ),
    ),
  );

  /// How the sign-in [id] stands.
  Future<SignInAnswer> signIn(String id) async =>
      SignInAnswer.of(await answerOf(_api.patientSignInRead(id: id)));

  /// Says the holder's birth [year].
  Future<SignInAnswer> sayBirthYear(String id, int year) async =>
      SignInAnswer.of(
        await answerOf(
          _api.patientSignInBirthYear(
            id: id,
            body: api.SignInBirthYear(year: year),
          ),
        ),
      );

  /// The number is new to its owner: an empty account.
  Future<SignInAnswer> beginAnew(String id) async => SignInAnswer.of(
    await answerOf(
      _api.patientSignInBirthYear(
        id: id,
        body: const api.SignInBirthYear(newHolder: true),
      ),
    ),
  );

  /// A code with which reception confirms the number.
  Future<CounterCode> claimPhone(String id) async =>
      CounterCode.of(await answerOf(_api.patientSignInClaim(id: id)));

  /// A code with which reception confirms the holder from their papers.
  Future<CounterCode> claimIdentity(String id) async =>
      CounterCode.of(await answerOf(_api.patientSignInIdentityClaim(id: id)));

  /// Agrees to the privacy text [version].
  Future<Json> agree(int version) async => plainJson(
    await answerOf(
      _api.patientConsentSave(
        body: api.PatientConsent(privacyVersion: version),
      ),
    ),
  );

  /// The account, as the server sent it.
  Future<Json> session() async =>
      plainJson(await answerOf(_api.patientSessionRead()));

  /// Ends this phone's session.
  Future<void> endSession() => answerOf(_api.patientSessionEnd());

  /// Asks for the account that [oldPhone] opened; its [CounterCode] and id.
  Future<(String, CounterCode)> startRecovery(String oldPhone) async {
    final started = await answerOf(
      _api.patientRecoveryStart(
        body: api.AccountRecoveryRequest(oldPhone: oldPhone),
      ),
    );
    return (
      started.id,
      CounterCode(
        code: started.code,
        qr: started.qr,
        expiresAt: started.expiresAt.toUtc(),
      ),
    );
  }

  /// How that stands; the older account's token comes once. While that account
  /// is open on another phone, `opensAt` says when it opens here.
  Future<({RecoveryState state, DateTime? opensAt, String? token})> recovery(
    String id,
  ) async {
    final read = await answerOf(_api.patientRecoveryRead(id: id));
    return (
      state: switch (read.state) {
        api.AccountRecoveryState.waiting => RecoveryState.waiting,
        api.AccountRecoveryState.expired => RecoveryState.expired,
        api.AccountRecoveryState.stopped => RecoveryState.stopped,
        api.AccountRecoveryState.done => RecoveryState.done,
      },
      opensAt: read.opensAt?.toUtc(),
      token: read.token,
    );
  }

  /// Keeps an account that is being deleted.
  Future<Json> restore() async => plainJson(
    await answerOf(
      _api.patientAccountRestore(body: api.PatientCommand(commandId: newId())),
    ),
  );

  /// A code to send from [phone], which the account will move to.
  Future<PhoneCode> startPhoneChange(String phone) async => PhoneCode.of(
    await answerOf(
      _api.patientPhoneChange(body: api.PhoneChangeRequest(phone: phone)),
    ),
  );

  /// How that stands. Throws `phone_in_use` when another account has it.
  Future<PhoneMove> phoneChange(String id) async =>
      _move(await answerOf(_api.patientPhoneChangeRead(id: id)));

  /// Takes the proven number from the other account.
  Future<PhoneMove> takePhone(String id) async => _move(
    await answerOf(
      _api.patientPhoneChangeTake(
        id: id,
        body: api.PatientCommand(commandId: newId()),
      ),
    ),
  );

  static PhoneMove _move(api.PhoneChange change) => (
    state: ProofState.of(change.state),
    moved: change.moved,
    phoneMasked: change.phoneMasked,
  );

  /// A code to send from the account's own number, which only a clinic has
  /// confirmed so far. Throws `conflict` when it is proven already.
  Future<PhoneCode> startSessionProof() async =>
      PhoneCode.of(await answerOf(_api.patientSessionProof()));

  /// How that proof stands; verified, the whole account is open here.
  Future<ProofState> sessionProof(String id) async => ProofState.of(
    (await answerOf(_api.patientSessionProofRead(id: id))).state,
  );

  /// What deleting the account would meet.
  Future<DeletionPlan> deletionPlan() async {
    final plan = await answerOf(_api.patientDeletionPlan());
    return (
      upcoming: plan.upcoming,
      cancellable: plan.cancellable,
      days: plan.days,
      inOneClinic: plan.inOneClinic,
    );
  }

  /// A code that proves the account's own number again; without one when it is
  /// proven [atReception].
  Future<PhoneCode> startDeletionProof({bool atReception = false}) async =>
      PhoneCode.of(
        await answerOf(
          _api.patientDeletionProof(
            body: api.DeletionProofRequest(
              way: atReception ? api.ProofWay.reception : null,
            ),
          ),
        ),
      );

  /// How that proof stands.
  Future<ProofState> deletionProof(String id) async => ProofState.of(
    (await answerOf(_api.patientDeletionProofRead(id: id))).state,
  );

  /// The same proof at reception.
  Future<CounterCode> claimDeletionProof(String id) async =>
      CounterCode.of(await answerOf(_api.patientDeletionProofClaim(id: id)));

  /// Deletes the account in some days; every session ends now. Answers the
  /// day it goes.
  Future<DateTime> delete({
    required String proofId,
    required String commandId,
    required bool cancelAppointments,
  }) async {
    final deleted = await answerOf(
      _api.patientAccountDelete(
        body: api.DeleteAccountRequest(
          commandId: commandId,
          proofId: proofId,
          appointments: cancelAppointments
              ? api.DeletionAppointments.cancel
              : api.DeletionAppointments.keep,
        ),
      ),
    );
    return deleted.deletesOn.toUtc();
  }
}
