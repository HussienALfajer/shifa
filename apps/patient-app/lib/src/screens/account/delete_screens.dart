import 'package:flutter/widgets.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:go_router/go_router.dart';
import 'package:patient_app/src/api/app_error.dart';
import 'package:patient_app/src/app/account.dart';
import 'package:patient_app/src/app/app_gate.dart';
import 'package:patient_app/src/app/providers.dart';
import 'package:patient_app/src/app/proving.dart';
import 'package:patient_app/src/app/routes.dart';
import 'package:patient_app/src/core/clinic_time.dart';
import 'package:patient_app/src/core/ids.dart';
import 'package:patient_app/src/core/phone_number.dart';
import 'package:patient_app/src/data/account/account_repository.dart';
import 'package:patient_app/src/data/account/phone_proof.dart';
import 'package:patient_app/src/screens/every.dart';
import 'package:patient_app/src/screens/loaded_view.dart';
import 'package:patient_app/src/screens/page.dart';
import 'package:patient_app/src/screens/pressing.dart';
import 'package:patient_app/src/screens/start/code_step.dart';
import 'package:patient_app/src/screens/start/proof_page.dart';
import 'package:patient_app/src/screens/start/sign_in_screen.dart';
import 'package:patient_app/src/screens/words.dart';
import 'package:shifa_ui/shifa_ui.dart';

/// What the deletion would meet, asked each time the screen opens.
final FutureProvider<DeletionPlan> deletionPlanProvider =
    FutureProvider.autoDispose<DeletionPlan>(
      (ref) => ref.watch(accountRepositoryProvider).deletionPlan(),
    );

/// The day the account just deleted goes; for the screen that says so.
final deletedOnProvider = NotifierProvider<DeletedOn, DateTime?>(DeletedOn.new);

/// See [deletedOnProvider].
class DeletedOn extends Notifier<DateTime?> {
  @override
  DateTime? build() => null;

  /// Deletes the account in some days. Every session ends with it.
  Future<void> delete({
    required String proofId,
    required String commandId,
    required bool cancelAppointments,
  }) async {
    final day = await ref
        .read(accountRepositoryProvider)
        .delete(
          proofId: proofId,
          commandId: commandId,
          cancelAppointments: cancelAppointments,
        );
    if (ref.mounted) state = day;
  }
}

enum _Step { what, appointments, proof }

/// «حذف حسابي»: what goes and what stays, the coming appointments, the
/// number proven again, and one last press (criteria 5, 51).
class DeleteScreen extends ConsumerStatefulWidget {
  /// From its first step.
  const new({super.key});

  @override
  ConsumerState<DeleteScreen> createState() => _DeleteScreenState();
}

class _DeleteScreenState extends ConsumerState<DeleteScreen> with Pressing {
  static final NotifierProvider<ProvingNotifier, Proving> _proof =
      provingProvider(ProofFor.deletion);

  final String _command = newId();
  _Step _step = _Step.what;
  bool _cancel = false;

  ProvingNotifier get _proving => ref.read(_proof.notifier);

  void _to(_Step step) => setState(() => _step = step);

  Future<void> _prove() async {
    final own = ref.read(ownPhoneProvider).value;
    if (await press(() => _proving.start(own)) && mounted) _to(_Step.proof);
  }

  void _leaveProof(DeletionPlan plan) {
    _proving.drop();
    _to(plan.upcoming > 0 ? _Step.appointments : _Step.what);
  }

  Future<void> _delete(String proofId) => press(
    () async {
      await ref
          .read(deletedOnProvider.notifier)
          .delete(
            proofId: proofId,
            commandId: _command,
            cancelAppointments: _cancel,
          );
      if (!mounted) return;
      final gate = ref.read(appGateProvider.notifier);
      context.go(Routes.deleted);
      // Every session ended with the request, this one too.
      await gate.signOut();
    },
    name: 'delete',
    onError: (error) {
      if (!isRefused(error, 'proof_needed')) return false;
      _proving.ended();
      return true;
    },
  );

  @override
  Widget build(BuildContext context) {
    final words = context.words;
    final proving = ref.watch(_proof);
    final plan = ref.watch(deletionPlanProvider);
    return switch (plan) {
      AsyncData(:final value) => switch (_step) {
        _Step.what => _what(value),
        _Step.appointments => _appointments(value),
        _Step.proof => _proofStep(value, proving),
      },
      AsyncError(:final error) => AppPage(
        title: words.patientAppDeleteTitle,
        fallback: Routes.privacy,
        children: [
          FailedNotice(
            error: AppError.from(error),
            onRetry: () async => ref.invalidate(deletionPlanProvider),
          ),
        ],
      ),
      _ => AppPage(
        title: words.patientAppDeleteTitle,
        fallback: Routes.privacy,
        children: const [Shapes(count: 2)],
      ),
    };
  }

  Widget _what(DeletionPlan plan) {
    final words = context.words;
    return AppPage(
      title: words.patientAppDeleteTitle,
      fallback: Routes.privacy,
      foot: [
        if (plan.upcoming > 0)
          MainButton.danger(
            words.patientAppContinue,
            () => _to(_Step.appointments),
          )
        else
          MainButton.danger(
            words.patientAppDeleteConfirm,
            _prove,
            busy: pressed == 'main',
          ),
        MainButton.light(
          words.patientAppUndo,
          () => goBack(context, fallback: Routes.privacy),
        ),
      ],
      children: [
        Say(
          words.patientAppDeleteIntro(
            days: words.patientAppDays(count: plan.days),
          ),
        ),
        ShifaFacts(
          facts: [
            ShifaFact(ShifaGlyphs.trash, words.patientAppDeleteGoes),
            ShifaFact(
              ShifaGlyphs.buildings,
              words.patientAppDeleteStays,
              words.patientAppDeleteStaysText,
            ),
          ],
        ),
        if (plan.inOneClinic && plan.upcoming == 0)
          Say.quiet(words.patientAppDeleteOneClinic),
      ],
    );
  }

  Widget _appointments(DeletionPlan plan) {
    final words = context.words;
    return AppPage(
      title: words.patientAppDeleteTitle,
      onBack: () => _to(_Step.what),
      foot: [
        MainButton.danger(
          words.patientAppDeleteConfirm,
          _prove,
          busy: pressed == 'main',
        ),
      ],
      children: [
        Say.strong(words.patientAppDeleteUpcoming(count: plan.upcoming)),
        Stacked(
          children: [
            ShifaOption(
              title: words.patientAppDeleteKeep,
              detail: words.patientAppDeleteKeepText,
              selected: !_cancel,
              onSelected: () => setState(() => _cancel = false),
            ),
            ShifaOption(
              title: words.patientAppDeleteCancel,
              detail: words.patientAppDeleteCancelText,
              selected: _cancel,
              // None can be called off any more.
              onSelected: plan.cancellable == 0
                  ? null
                  : () => setState(() => _cancel = true),
            ),
          ],
        ),
        if (plan.inOneClinic) Say.quiet(words.patientAppDeleteOneClinic),
      ],
    );
  }

  Widget _proofStep(DeletionPlan plan, Proving state) {
    final words = context.words;
    final code = state.code;
    if (code != null && state.proof == ProofState.verified) {
      return AppPage(
        title: words.patientAppDeleteTitle,
        onBack: () => _leaveProof(plan),
        foot: [
          MainButton.danger(
            words.patientAppDeleteNow,
            () => _delete(code.id),
            busy: pressed == 'delete',
          ),
          MainButton.light(
            words.patientAppUndo,
            busy ? null : () => goBack(context, fallback: Routes.privacy),
          ),
        ],
        children: [
          ShifaNotice(
            tone: ShifaStatusTone.success,
            glyph: ShifaGlyphs.success,
            title: words.patientAppDeleteLast,
            text: words.patientAppDeleteLastText,
          ),
        ],
      );
    }
    final counter = state.counter;
    return Every(
      SignInScreen.period,
      onTick: _proving.check,
      child: counter != null
          ? CounterPage(counter, onBack: _proving.dropCounter)
          : !state.begun
          ? const SizedBox.expand()
          : ProofPage(
              now: ref.read(nowProvider),
              code: state.code,
              proof: state.proof,
              sentAt: state.sentAt,
              phone:
                  state.phone ?? ref.watch(accountProvider).value?.phoneMasked,
              trouble: state.trouble,
              troubleUntil: state.troubleUntil,
              pressed: pressed,
              onWhatsApp: () => press(
                () => openWhatsApp(ref, context, _proving.openWhatsApp),
              ),
              onAgain: () => press(_proving.again, name: 'again'),
              onDesk: () => press(_proving.toCounter, name: 'desk'),
              onBack: () => _leaveProof(plan),
            ),
    );
  }
}

/// «يُحذف حسابك يوم 6/1/2027».
class DeletedScreen extends ConsumerWidget {
  /// After the account was deleted.
  const new({super.key});

  @override
  Widget build(BuildContext context, WidgetRef ref) {
    final words = context.words;
    final day = ref.watch(deletedOnProvider);
    void on() => context.go(Routes.welcome);
    return AppPage(
      centred: true,
      onBack: on,
      foot: [MainButton(words.patientAppOk, on)],
      children: [
        OneThing(
          glyph: ShifaGlyphs.trash,
          tone: ShifaIconBoxTone.quiet,
          title: day == null
              ? words.patientAppRestoreTitle
              : words.patientAppDeletedTitle(
                  date: ltr(dateText(clinicTime(day))),
                ),
          lines: [words.patientAppDeletedText],
        ),
      ],
    );
  }
}
