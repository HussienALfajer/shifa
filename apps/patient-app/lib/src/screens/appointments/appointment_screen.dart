import 'dart:async';

import 'package:flutter/widgets.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:go_router/go_router.dart';
import 'package:patient_app/src/api/app_error.dart';
import 'package:patient_app/src/app/appointment_changes.dart';
import 'package:patient_app/src/app/appointments.dart';
import 'package:patient_app/src/app/family.dart';
import 'package:patient_app/src/app/messages.dart';
import 'package:patient_app/src/app/providers.dart';
import 'package:patient_app/src/app/routes.dart';
import 'package:patient_app/src/data/appointments/appointment.dart';
import 'package:patient_app/src/data/appointments/appointment_lists.dart';
import 'package:patient_app/src/screens/appointments/appointment_notices.dart';
import 'package:patient_app/src/screens/appointments/appointment_words.dart';
import 'package:patient_app/src/screens/appointments/book_again.dart';
import 'package:patient_app/src/screens/appointments/visit_parts.dart';
import 'package:patient_app/src/screens/doctor/doctor_parts.dart';
import 'package:patient_app/src/screens/doctor/doctor_words.dart';
import 'package:patient_app/src/screens/loaded_view.dart';
import 'package:patient_app/src/screens/page.dart';
import 'package:patient_app/src/screens/pressing.dart';
import 'package:patient_app/src/screens/sheets.dart';
import 'package:patient_app/src/screens/when.dart';
import 'package:patient_app/src/screens/words.dart';
import 'package:shifa_ui/shifa_ui.dart';

/// One appointment: when, whose, where, and what can be done with it now
/// (board `A11bAppointments`).
class AppointmentScreen extends ConsumerStatefulWidget {
  /// The appointment [id].
  const new(this.id, {super.key});

  /// Which.
  final String id;

  @override
  ConsumerState<AppointmentScreen> createState() => _AppointmentScreenState();
}

class _AppointmentScreenState extends ConsumerState<AppointmentScreen>
    with Pressing {
  /// Asks first, then calls [item] off, or withdraws a request for it.
  Future<void> _cancel(Appointment item) async {
    final words = context.words;
    final now = ref.read(nowProvider)();
    final waiting = item.state == AppointmentState.waiting;
    final who = whoOf(ref.read(familyProvider).value, item);
    final when = words.whenOf(item, now);
    final navigator = Navigator.of(context);
    var move = false;
    final sure = await confirmSheet(
      context,
      title: waiting
          ? words.patientAppWithdrawAsk
          : words.patientAppCancelAsk(who: who, name: item.givenName),
      body: [
        Say(
          waiting
              ? words.patientAppWithdrawAskText(
                  when: when,
                  doctor: item.doctor.name,
                )
              : words.patientAppCancelAskText(
                  when: when,
                  doctor: item.doctor.name,
                ),
        ),
      ],
      confirm: waiting
          ? words.patientAppWithdrawRequest
          : words.patientAppCancel,
      cancel: words.patientAppKeepIt,
      others: [
        if (item.can(AppointmentAct.move))
          MainButton.second(words.patientAppMoveInstead, () {
            move = true;
            navigator.pop(false);
          }),
      ],
    );
    if (!mounted) return;
    if (move) return _move();
    if (!sure) return;
    // What came of it shows on this screen, also a refusal.
    await press(
      () => ref.read(appointmentChangesProvider).make(Change.cancel, item),
      name: 'cancel',
    );
  }

  void _move() => unawaited(context.push(Routes.moveAppointment(widget.id)));

  Future<void> _withdrawMove() => press(
    () async {
      final json = await ref
          .read(appointmentsRepositoryProvider)
          .withdrawMove(widget.id);
      await ref.read(appointmentChangesProvider).took(json);
    },
    name: 'withdraw',
    onError: (error) {
      final words = context.words;
      final message = switch (error) {
        RefusedError(code: 'request_handled') => Message(
          words.patientAppMoveHandled,
        ),
        RefusedError(code: 'call_clinic') => Message(
          words.patientAppLateTitle,
          tone: ShifaSnackbarTone.error,
        ),
        _ => null,
      };
      if (message == null) return false;
      ref.read(appointmentChangesProvider).readAgain(widget.id);
      ref.read(messageProvider.notifier).say(message);
      return true;
    },
  );

  @override
  Widget build(BuildContext context) {
    final words = context.words;
    final loaded = ref.watch(appointmentProvider(widget.id));
    if (loaded.error case RefusedError(status: 404)) return const _Gone();
    return LoadedPage(
      title: words.patientAppAppointmentTitle,
      loaded: loaded,
      fallback: Routes.appointments,
      onRetry: ref.read(appointmentProvider(widget.id).notifier).refresh,
      builder: (context, detail) => AppPage(
        // What a change came to stands at the top: the page starts there.
        key: ValueKey((_change?.change, _change?.refused)),
        title: words.patientAppAppointmentTitle,
        fallback: Routes.appointments,
        foot: _foot(detail.appointment),
        children: [
          if (loaded.stale) AsOf(loaded, now: ref.read(nowProvider)()),
          ..._body(detail),
        ],
      ),
    );
  }

  WaitingChange? get _change =>
      ref.watch(waitingChangesProvider.select((all) => all.value?[widget.id]));

  List<Widget> _body(AppointmentDetail detail) {
    final words = context.words;
    final item = detail.appointment;
    final now = ref.watch(nowProvider)();
    final change = _change;
    final until = item.changeUntil;
    final sent = change != null && change.refused == null;
    return [
      AppointmentHead(item, badge: words.badgeOf(item, change)),
      if (change != null)
        ChangeNotice(
          change,
          until: until == null ? null : words.until(until, now),
        ),
      ...appointmentNotices(words, item, now, changing: sent),
      if (item.state == AppointmentState.declined ||
          item.state == AppointmentState.unanswered ||
          item.state == AppointmentState.cancelled)
        NearestTimes(detail),
      if (item.stands && !item.unavailable) VisitPlaceCard(item),
      if (item.state == AppointmentState.booked && !item.unavailable)
        ShifaCard(
          child: ShifaFacts(
            facts: [
              ShifaFact(ShifaGlyphs.banknote, words.feeLine(item.fee)),
              if (item.bring case final bring?)
                ShifaFact(ShifaGlyphs.info, words.patientAppBring(what: bring)),
              if (_changeLine(item, now) case final line?)
                ShifaFact(ShifaGlyphs.calendar, line),
            ],
          ),
        ),
      if (item.papers > 0)
        ShifaRowList(
          rows: [
            ShifaRow(
              title: words.patientAppVisitPapersTitle,
              subtitle: words.patientAppPapersCount(count: item.papers),
              leading: const ShifaIconBox(ShifaGlyphs.document),
              onPressed: () => context.go(Routes.file),
            ),
          ],
        ),
      if (!sent) ..._acts(item),
    ];
  }

  String? _changeLine(Appointment item, DateTime now) {
    final words = context.words;
    if (!item.can(AppointmentAct.cancel)) return null;
    final until = item.changeUntil;
    if (until == null) return words.patientAppCancelUntilCalled;
    final when = words.until(until, now);
    return item.can(AppointmentAct.move)
        ? words.patientAppChangeUntil(when: when)
        : words.patientAppCancelUntil(when: when);
  }

  List<Widget> _acts(Appointment item) {
    final words = context.words;
    void cancel() => unawaited(_cancel(item));
    if (item.state == AppointmentState.waiting) {
      return [
        if (item.can(AppointmentAct.cancel))
          MainButton.light(
            words.patientAppWithdrawRequest,
            cancel,
            busy: pressed == 'cancel',
          ),
      ];
    }
    if (item.move?.state == AppointmentState.waiting) {
      return [
        MainButton.light(
          words.patientAppWithdrawMove,
          () => unawaited(_withdrawMove()),
          busy: pressed == 'withdraw',
        ),
        if (item.can(AppointmentAct.cancel))
          MainButton.light(
            words.patientAppCancel,
            cancel,
            busy: pressed == 'cancel',
          ),
      ];
    }
    final move = item.can(AppointmentAct.move);
    if (!move && !item.can(AppointmentAct.cancel)) return const [];
    return [
      ButtonRow(
        children: [
          if (move) ShifaButton(label: words.patientAppMove, onPressed: _move),
          if (item.can(AppointmentAct.cancel))
            ShifaButton(
              label: words.patientAppCancel,
              variant: ShifaButtonVariant.ghost,
              loading: pressed == 'cancel',
              onPressed: cancel,
            ),
        ],
      ),
    ];
  }

  List<Widget> _foot(Appointment item) {
    final words = context.words;
    final phone = item.place.phone;
    final change = _change;
    Widget call({bool main = false}) =>
        (main ? MainButton.new : MainButton.light)(
          words.patientAppCallClinic,
          () => unawaited(dial(ref, phone!)),
          glyph: ShifaGlyphs.phone,
        );
    if (item.unavailable) return [if (phone != null) call(main: true)];
    switch (item.state) {
      case AppointmentState.declined || AppointmentState.unanswered:
      case AppointmentState.cancelled
          when item.cancelledBy != Canceller.patient:
        return [
          MainButton(
            words.patientAppAllTimes,
            () => bookAgain(context, ref, item),
          ),
          if (phone != null) call(),
        ];
      case AppointmentState.cancelled:
        return [
          MainButton(
            words.patientAppBookOther,
            () => bookAgain(context, ref, item),
          ),
        ];
      case AppointmentState.past:
        return [
          if (item.can(AppointmentAct.rebook))
            MainButton(
              words.patientAppBookSame,
              () => bookAgain(context, ref, item),
            ),
        ];
      case AppointmentState.waiting:
        return const [];
      case AppointmentState.booked:
    }
    if (change != null && change.refused == null) return const [];
    return [
      if (item.can(AppointmentAct.follow))
        MainButton(
          words.patientAppFollowTurn,
          () => unawaited(context.push(Routes.turn(item.id))),
        )
      else if ((change?.refused == 'too_late' ||
              change?.refused == 'call_clinic') &&
          phone != null)
        call(main: true)
      else if (item.can(AppointmentAct.confirm))
        ConfirmButton(
          item,
          label: item.movedFrom == null ? null : words.patientAppSuitsMe,
        ),
    ];
  }
}

/// It is not among the family's appointments any more.
class _Gone extends StatelessWidget {
  const new();

  @override
  Widget build(BuildContext context) {
    final words = context.words;
    return AppPage(
      title: words.patientAppAppointmentTitle,
      fallback: Routes.appointments,
      centred: true,
      foot: [
        MainButton(
          words.patientAppOpenAppointments,
          () => context.go(Routes.appointments),
        ),
      ],
      children: [
        OneThing(
          glyph: ShifaGlyphs.calendar,
          tone: ShifaIconBoxTone.quiet,
          title: words.patientAppAppointmentGoneTitle,
          lines: [words.patientAppAppointmentGoneText],
        ),
      ],
    );
  }
}
