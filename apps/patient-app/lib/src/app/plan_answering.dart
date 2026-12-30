import 'package:api_client_dart/api_client_dart.dart' as api;
import 'package:flutter/foundation.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:flutter_riverpod/misc.dart';
import 'package:patient_app/src/api/app_error.dart';
import 'package:patient_app/src/app/app_gate.dart';
import 'package:patient_app/src/app/connection_state.dart';
import 'package:patient_app/src/app/opened_paper.dart';
import 'package:patient_app/src/app/papers.dart';
import 'package:patient_app/src/app/phone_lock.dart';
import 'package:patient_app/src/core/ids.dart';
import 'package:patient_app/src/data/papers/plan.dart';
import 'package:patient_app/src/data/papers/plan_draft.dart';

/// Where the patient is between reading a plan and having answered it. All
/// of it is one address: back goes a step back.
enum PlanStep {
  /// Reads, and answers treatment by treatment.
  reading,

  /// Looks at all of the answer once more.
  last,

  /// Proves that the phone is theirs (the file's lock is on).
  lock,

  /// The answer was not taken.
  refused,

  /// It arrived.
  sent,
}

/// Why the last page still holds the answer.
enum PlanUnsent {
  /// The line broke after it went out: it may have arrived.
  lost,

  /// There was no connection to send it.
  offline,

  /// The server failed: it may have arrived.
  failed,

  /// Sent too often.
  tooMany,

  /// The phone's lock was not opened.
  locked,
}

/// Why an answer was refused.
enum PlanRefusal {
  /// The dentist sent a newer offer meanwhile.
  changed,

  /// Another answer was recorded meanwhile.
  stale,

  /// The one that went out before this one did arrive, though the line broke.
  arrived,

  /// The offer's last day is over.
  expired,

  /// The clinic changed the offer and has not sent that yet.
  newerNotSent,

  /// The clinic stopped the plan.
  stopped,

  /// A treatment was made meanwhile.
  done,

  /// A treatment is on an invoice.
  charged,

  /// Only the clinic can take it now.
  clinic,

  /// This account may not answer it any more.
  reader,
}

/// An answer that is under way.
@immutable
class PlanAnswering {
  /// At [step].
  const new({
    this.step = PlanStep.reading,
    this.draft = const PlanDraft(),
    this.sending = false,
    this.unsent,
    this.unsure = false,
    this.refusal,
    this.kept = false,
    this.stillBooked = const [],
  });

  /// Where the patient is.
  final PlanStep step;

  /// What they said and did not send.
  final PlanDraft draft;

  /// Whether it is on its way.
  final bool sending;

  /// Why it is still here.
  final PlanUnsent? unsent;

  /// Whether an answer went out and nobody knows if it arrived: until that
  /// is known, nothing here may say that it was not sent.
  final bool unsure;

  /// Why it was refused. It stays with the plan while only the clinic can
  /// take an answer.
  final PlanRefusal? refusal;

  /// The plan changed under these answers: those to what did not change
  /// stand, and the patient is told.
  final bool kept;

  /// The appointments of what was taken back, once it was sent.
  final List<Booking> stillBooked;
}

/// The answer to the plan of a paper's id.
final NotifierProviderFamily<PlanAnsweringNotifier, PlanAnswering, String>
planAnsweringProvider = NotifierProvider.autoDispose
    .family<PlanAnsweringNotifier, PlanAnswering, String>(
      PlanAnsweringNotifier.new,
    );

/// Takes the patient's answer from the first press to the clinic (spec B-02a
/// criteria 17, 18, 20). What was confirmed is sent as one command: sent
/// again after a lost answer it is the same one, and counts once.
class PlanAnsweringNotifier extends Notifier<PlanAnswering> {
  /// Of the paper [id].
  new(this.id);

  /// The paper's id.
  final String id;

  /// The answer that went out last, or is about to.
  api.AnswerPaperRequest? _request;

  /// The answers of which nobody knows whether they arrived.
  final List<api.AnswerPaperRequest> _lost = [];

  /// The appointments of what it takes back.
  List<Booking> _booked = const [];

  @override
  PlanAnswering build() {
    _request = null;
    _lost.clear();
    // Another account, or none: nothing of this one is left.
    ref.watch(appGateProvider.select((s) => s.store));
    // An answer that was not sent outlives the page: the file may lock over
    // it, and the patient may look at another paper first.
    KeepAliveLink? kept;
    listenSelf((_, now) {
      if (now.draft.isEmpty) {
        kept?.close();
        kept = null;
      } else {
        kept ??= ref.keepAlive();
      }
    });
    TreatmentPlan? seen;
    ref.listen(openedPaperProvider(id), (before, now) {
      final was = seen ?? before?.paper?.plan;
      final plan = now.paper?.plan;
      seen = plan ?? was;
      if (was != null && plan != null && !was.isSameAs(plan)) {
        _changed(was, plan);
      }
    });
    return const PlanAnswering();
  }

  OpenedPaperNotifier get _paper => ref.read(openedPaperProvider(id).notifier);

  TreatmentPlan? get _plan => ref.read(openedPaperProvider(id)).paper?.plan;

  /// Another offer or another answer took the place of what was read.
  void _changed(TreatmentPlan was, TreatmentPlan plan) {
    if (state.sending || state.step == PlanStep.refused) return;
    if (state.step == PlanStep.sent || state.draft.isEmpty) return;
    // What the patient said since then is theirs to send yet.
    if (_landed(plan) && _isSaid(_request!, state.draft, was)) return _sent();
    // Never what is confirmed under the finger that confirms it.
    state = PlanAnswering(
      draft: state.draft.on(plan),
      kept: true,
      unsure: state.unsure,
    );
  }

  /// Whether [plan] is what the lost answer made of it: it arrived.
  bool _landed(TreatmentPlan plan) {
    final request = _request;
    return state.unsure && request != null && _isMadeBy(request, plan);
  }

  static bool _isMadeBy(api.AnswerPaperRequest request, TreatmentPlan plan) {
    if (plan.offerNumber != request.offerNumber) return false;
    if (plan.answersVersion <= request.answersVersion) return false;
    final items = {for (final item in plan.items) item.id: item};
    return request.items.every((said) {
      final item = items[said.id];
      if (item == null) return false;
      return switch (said.answer) {
        api.PlanAnswer.yes => item.isTaken,
        api.PlanAnswer.no => item.state == TreatmentState.declined,
        _ => !item.isTaken && item.state != TreatmentState.declined,
      };
    });
  }

  static bool _isSaid(
    api.AnswerPaperRequest request,
    PlanDraft draft,
    TreatmentPlan plan,
  ) {
    final said = draft.on(plan).answersOn(plan);
    return request.items.length == said.length &&
        request.items.every((item) => said[item.id]?.name == item.answer.name);
  }

  void _sent([List<Booking>? stillBooked]) {
    _request = null;
    _lost.clear();
    state = PlanAnswering(
      step: PlanStep.sent,
      stillBooked: stillBooked ?? _booked,
    );
  }

  void _say(PlanDraft Function(PlanDraft draft) change) {
    final plan = _plan;
    if (plan == null) return;
    state = PlanAnswering(
      draft: change(state.draft.on(plan)),
      kept: state.kept,
      unsure: state.unsure,
    );
  }

  /// Answers [item] of [question].
  void say(PlanQuestion question, Treatment item, PlanAnswer answer) =>
      _say((draft) => draft.say(question, item, answer));

  /// None of the solutions of [question].
  void none(PlanQuestion question) => _say((draft) => draft.none(question));

  /// Opens the answer to [question] again.
  void reopen(PlanQuestion question) => _say((draft) => draft.reopen(question));

  /// Leaves the answers that were sent as they were.
  void leave() {
    if (_plan case final plan?) _say((draft) => draft.leave(plan));
  }

  /// To the last page.
  void review() => _to(PlanStep.last);

  /// To the plan.
  void read() => _to(PlanStep.reading);

  /// A step back; true when there was one.
  bool back() {
    if (state.sending) return true;
    switch (state.step) {
      case PlanStep.reading:
        // The clinic may take an answer again by the next time.
        if (state.refusal != null) {
          state = PlanAnswering(draft: state.draft, kept: state.kept);
        }
        return false;
      case PlanStep.lock:
        _to(PlanStep.last);
      case PlanStep.last || PlanStep.refused || PlanStep.sent:
        _to(PlanStep.reading);
    }
    return true;
  }

  void _to(PlanStep step, {PlanUnsent? unsent}) => state = PlanAnswering(
    step: step,
    draft: state.draft,
    kept: state.kept,
    unsent: unsent,
    unsure: state.unsure,
    refusal: state.refusal == PlanRefusal.clinic ? state.refusal : null,
  );

  /// The last page is confirmed: asks for the phone's lock first when the
  /// file has one, then sends.
  Future<void> confirm() async {
    final plan = _plan;
    if (state.sending || plan == null) return;
    final request = _requestOf(plan);
    final wantsLock = ref.read(fileLockSettingProvider) ?? false;
    if (wantsLock && request.lockProven == null) {
      final hasLock = await ref.read(phoneLockProvider).available();
      if (!ref.mounted || state.step != PlanStep.last) return;
      // Whoever took the phone's lock off knew its code (`MedicalPage`).
      if (hasLock) return _to(PlanStep.lock);
    }
    await _send(request);
  }

  /// Opens the phone's lock under the title [reason], and sends.
  Future<void> prove(String reason) async {
    if (state.sending) return;
    final isOpen = await ref.read(phoneLockProvider).unlock(reason);
    final plan = ref.mounted ? _plan : null;
    if (plan == null || state.step != PlanStep.lock) return;
    if (!isOpen) return _to(PlanStep.last, unsent: PlanUnsent.locked);
    final request = _requestOf(plan);
    await _send(
      _request = api.AnswerPaperRequest(
        commandId: request.commandId,
        offerNumber: request.offerNumber,
        answersVersion: request.answersVersion,
        items: request.items,
        lockProven: true,
      ),
    );
  }

  /// What is sent of [plan] now: the command that went out before, as long
  /// as it says the same.
  api.AnswerPaperRequest _requestOf(TreatmentPlan plan) {
    final said = state.draft.on(plan).answersOn(plan);
    final items = [
      for (final MapEntry(:key, :value) in said.entries)
        api.PlanAnswerInput(
          id: key,
          answer: switch (value) {
            PlanAnswer.yes => api.PlanAnswer.yes,
            PlanAnswer.no => api.PlanAnswer.no,
            PlanAnswer.open => api.PlanAnswer.open,
          },
        ),
    ];
    final before = _request;
    if (before != null &&
        before.offerNumber == plan.offerNumber &&
        before.answersVersion == plan.answersVersion &&
        _isSaid(before, state.draft, plan)) {
      return before;
    }
    return _request = api.AnswerPaperRequest(
      commandId: newId(),
      offerNumber: plan.offerNumber,
      answersVersion: plan.answersVersion,
      items: items,
      lockProven: null,
    );
  }

  Future<void> _send(api.AnswerPaperRequest request) async {
    if (request.items.isEmpty) return _to(PlanStep.reading);
    final draft = state.draft;
    final papers = ref.read(papersProvider.notifier);
    final hadLine = ref.read(onlineProvider);
    final plan = _plan;
    _booked = [if (plan != null) ...draft.on(plan).stillBooked(plan)];
    state = PlanAnswering(
      step: PlanStep.last,
      draft: draft,
      kept: state.kept,
      unsure: state.unsure,
      sending: true,
    );
    try {
      final answered = await ref
          .read(paperRepositoryProvider)
          .answer(id, request);
      // The list says so too, also when nobody looks at the plan any more.
      papers.again().ignore();
      if (!ref.mounted) return;
      _request = null;
      await _paper.takePlan(answered.plan);
      if (!ref.mounted) return;
      _sent([
        for (final still in answered.stillBooked)
          (id: still.appointment.id, startsAt: still.appointment.startsAt),
      ]);
    } on Object catch (thrown) {
      if (!ref.mounted) return;
      await _failed(AppError.from(thrown), draft, of: plan, hadLine: hadLine);
    }
  }

  Future<void> _failed(
    AppError error,
    PlanDraft draft, {
    required TreatmentPlan? of,
    required bool hadLine,
  }) async {
    void stay(PlanUnsent told, {bool unsure = false}) {
      final plan = _plan;
      final isUnsure = unsure || state.unsure;
      if (_request case final request? when unsure) _lost.add(request);
      state = PlanAnswering(draft: draft, kept: state.kept, unsure: isUnsure);
      if (plan != null && _landed(plan)) return _sent();
      // The first of them may have arrived, whatever became of this one.
      final why = isUnsure && told == PlanUnsent.offline
          ? PlanUnsent.lost
          : told;
      // The plan changed while it was on its way: it is read anew first.
      final isNew = plan != null && of != null && !plan.isSameAs(of);
      state = PlanAnswering(
        step: isNew ? PlanStep.reading : PlanStep.last,
        draft: isNew ? draft.on(plan) : draft,
        kept: isNew || state.kept,
        unsent: isNew ? null : why,
        unsure: isUnsure,
      );
    }

    switch (error) {
      case OfflineError(:final unsent):
        // A line that breaks under a request looks the same as none.
        return unsent && !hadLine
            ? stay(PlanUnsent.offline)
            : stay(PlanUnsent.lost, unsure: true);
      case TooManyError():
        return stay(PlanUnsent.tooMany);
      case RefusedError(status: 404 || 410) && final refused:
        // Taken back meanwhile: the paper's own page says so.
        state = const PlanAnswering();
        return await _paper.refused(refused);
      case RefusedError(:final code, :final body):
        final why = _refusals[code];
        // Its own id is no longer good: the next one is another command.
        _request = null;
        if (why == null) return stay(PlanUnsent.failed);
        return await _refused(why, body['planCopy'], draft);
      case _:
        return stay(PlanUnsent.failed, unsure: true);
    }
  }

  static const Map<String, PlanRefusal> _refusals = {
    'offer_changed': PlanRefusal.changed,
    'stale': PlanRefusal.stale,
    'offer_expired': PlanRefusal.expired,
    'newer_not_sent': PlanRefusal.newerNotSent,
    'plan_stopped': PlanRefusal.stopped,
    'item_done': PlanRefusal.done,
    'item_charged': PlanRefusal.charged,
    'record_held': PlanRefusal.clinic,
    'currency_off': PlanRefusal.clinic,
    'call_clinic': PlanRefusal.clinic,
    'other_adult': PlanRefusal.reader,
    'guardian_needed': PlanRefusal.reader,
    'phone_unproven': PlanRefusal.reader,
  };

  /// The plan as it stands now comes with most refusals; without it, the
  /// paper is asked for again.
  Future<void> _refused(PlanRefusal why, Object? copy, PlanDraft draft) async {
    api.PlanCopy? plan;
    if (copy is Map<String, Object?>) {
      try {
        plan = api.PlanCopy.fromJson(copy);
      } on Object {
        // Of a newer server: it is asked for in the way this one reads.
      }
    }
    if (plan != null) {
      await _paper.takePlan(plan);
    } else {
      await _paper.retry();
    }
    if (!ref.mounted) return;
    ref.read(papersProvider.notifier).again().ignore();
    final now = _plan;
    final left = now == null ? draft : draft.on(now);
    // No answer of somebody else's: their own, whose reply was lost.
    final isOwn =
        why == PlanRefusal.stale &&
        now != null &&
        _lost.any((request) => _isMadeBy(request, now));
    _lost.clear();
    state = PlanAnswering(
      step: PlanStep.refused,
      draft: left,
      // Said with the plan, where the plan is what changed.
      kept: why != PlanRefusal.clinic && !left.isEmpty,
      refusal: isOwn ? PlanRefusal.arrived : why,
    );
  }
}
