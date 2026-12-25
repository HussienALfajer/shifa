import 'dart:async';

import 'package:flutter/widgets.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:go_router/go_router.dart';
import 'package:patient_app/src/app/booking.dart';
import 'package:patient_app/src/app/providers.dart';
import 'package:patient_app/src/app/routes.dart';
import 'package:patient_app/src/core/phone_number.dart';
import 'package:patient_app/src/screens/book/book_parts.dart';
import 'package:patient_app/src/screens/book/booked_view.dart';
import 'package:patient_app/src/screens/book/choose_steps.dart';
import 'package:patient_app/src/screens/book/confirm_steps.dart';
import 'package:patient_app/src/screens/doctor/doctor_parts.dart';
import 'package:patient_app/src/screens/every.dart';
import 'package:patient_app/src/screens/loaded_view.dart';
import 'package:patient_app/src/screens/page.dart';
import 'package:patient_app/src/screens/pressing.dart';
import 'package:patient_app/src/screens/when.dart';
import 'package:patient_app/src/screens/words.dart';
import 'package:shifa_ui/shifa_ui.dart';

/// Booking, one step at a time (board `A11bBook`); the address stays the
/// same, so that a phone's back never opens a step that is over.
class BookScreen extends ConsumerStatefulWidget {
  /// Wherever the patient stands.
  const new({super.key});

  @override
  ConsumerState<BookScreen> createState() => _BookScreenState();
}

class _BookScreenState extends ConsumerState<BookScreen> {
  @override
  void initState() {
    super.initState();
    unawaited(Future.microtask(_resume));
  }

  Future<void> _resume() async {
    if (mounted) await ref.read(bookingProvider.notifier).resume();
  }

  void _tick() {
    final state = ref.read(bookingProvider);
    if (state.hold == null) return;
    if (holdLeft(state, ref.read(nowProvider)()) == null) {
      unawaited(ref.read(bookingProvider.notifier).over());
    }
    // The minutes left are told anew.
    setState(() {});
  }

  Future<void> _agree() async {
    final agreed = await context.push<bool>(Routes.reconsent);
    if ((agreed ?? false) && mounted) {
      await ref.read(bookingProvider.notifier).again();
    }
  }

  @override
  Widget build(BuildContext context) {
    ref.listen(bookingProvider.select((state) => state.stop), (_, stop) {
      if (stop is PrivacyStop) unawaited(_agree());
    });
    final state = ref.watch(bookingProvider);
    final screen = switch (state.stop) {
      final OverStop stop => _OverView(stop),
      SameDayStop() || LimitStop() || ByPhoneStop() => const _StopView(),
      _ => switch (state.step) {
        BookStep.none => _None(lost: state.lost),
        BookStep.type => const TypeStep(),
        // Another kind of visit has other days.
        BookStep.time => TimeStep(key: ValueKey(state.typeId)),
        BookStep.signIn => const SignInStepOfBooking(),
        BookStep.who => const WhoStep(),
        BookStep.review => ReviewStep(key: ValueKey(state.hold?.id)),
        BookStep.share => const ShareStep(),
        BookStep.sending => const SendingStep(),
        BookStep.done => const BookedView(),
      },
    };
    if (state.hold == null) return screen;
    return Every(const Duration(seconds: 1), onTick: _tick, child: screen);
  }
}

class _None extends StatelessWidget {
  const new({required this.lost});

  final bool lost;

  @override
  Widget build(BuildContext context) {
    final words = context.words;
    return AppPage(
      title: words.patientAppBookTitle,
      fallback: Routes.search,
      children: [
        if (lost)
          ShifaEmptyState(
            glyph: ShifaGlyphs.clock,
            title: words.patientAppBookLost,
            text: words.patientAppBookLostText,
            action: ShifaButton(
              label: words.patientAppDoctorOther,
              variant: ShifaButtonVariant.primary,
              onPressed: () => context.go(Routes.search),
            ),
          )
        else
          const Shapes(count: 2),
      ],
    );
  }
}

/// The minutes the time was held for are over.
class _OverView extends ConsumerStatefulWidget {
  const new(this.stop);

  final OverStop stop;

  @override
  ConsumerState<_OverView> createState() => _OverViewState();
}

class _OverViewState extends ConsumerState<_OverView> with Pressing {
  @override
  Widget build(BuildContext context) {
    final words = context.words;
    final state = ref.watch(bookingProvider);
    final booking = ref.read(bookingProvider.notifier);
    final free = widget.stop.stillFree;
    final at = state.pick?.at;
    return BookPage(
      step: switch (state.step) {
        BookStep.type => 1,
        BookStep.who || BookStep.signIn => 3,
        _ => 4,
      },
      foot: [
        if (free)
          MainButton(
            at == null
                ? words.patientAppBookNumberAgain
                : words.patientAppBookTimeAgain,
            () => press(booking.holdAgain),
            busy: busy,
          ),
        if (free)
          MainButton.light(
            words.patientAppOtherTime,
            busy ? null : booking.otherTime,
          )
        else
          MainButton(words.patientAppOtherTime, booking.otherTime),
      ],
      children: [
        ShifaNotice(
          tone: ShifaStatusTone.warning,
          glyph: ShifaGlyphs.clock,
          title: words.patientAppHoldOverTitle,
          text: at == null
              ? words.patientAppHoldOverNumber
              : free
              ? words.patientAppHoldOverStillFree(time: words.clock(at))
              : words.patientAppHoldOverText(time: words.clock(at)),
        ),
        const BookSummary(),
      ],
    );
  }
}

/// What only the patient or the clinic can sort out.
class _StopView extends ConsumerWidget {
  const new();

  @override
  Widget build(BuildContext context, WidgetRef ref) {
    final words = context.words;
    final state = ref.watch(bookingProvider);
    final booking = ref.read(bookingProvider.notifier);
    final whom = Whom(ref, state);
    final phone = clinicPhoneOf(state);
    MainButton call({bool light = false}) =>
        (light ? MainButton.light : MainButton.new)(
          words.patientAppCallClinic,
          phone == null ? null : () => dial(ref, phone),
          glyph: ShifaGlyphs.phone,
        );
    void appointments([String? id]) {
      unawaited(booking.leave());
      context.go(Routes.appointments);
      if (id != null) unawaited(context.push(Routes.appointment(id)));
    }

    final (notice, foot) = switch (state.stop) {
      SameDayStop(:final appointmentId, :final startsAt) => (
        ShifaNotice(
          tone: ShifaStatusTone.info,
          glyph: ShifaGlyphs.calendar,
          title: words.patientAppSameDayTitle(
            who: whom.key,
            name: whom.name,
            doctor: state.page!.doctor.name,
          ),
          text: startsAt == null
              ? words.patientAppSameDayTextNone
              : words.patientAppSameDayText(when: words.exact(startsAt)),
        ),
        [
          if (appointmentId != null)
            MainButton(
              words.patientAppOpenAppointment,
              () => appointments(appointmentId),
            ),
          MainButton.light(words.patientAppOtherDay, booking.otherTime),
        ],
      ),
      LimitStop(:final ofAccount, :final count) => (
        ShifaNotice(
          tone: ShifaStatusTone.warning,
          glyph: ShifaGlyphs.calendar,
          title: ofAccount
              ? words.patientAppLimitAccountTitle(count: count)
              : words.patientAppLimitClinicTitle(
                  who: whom.key,
                  name: whom.name,
                  count: count,
                ),
          text: words.patientAppLimitText,
        ),
        [
          MainButton(
            words.patientAppLimitOpen(who: ofAccount ? 'self' : whom.key),
            appointments,
          ),
          call(light: true),
        ],
      ),
      final stop => (
        ShifaNotice(
          tone: ShifaStatusTone.info,
          glyph: ShifaGlyphs.phone,
          title: words.patientAppBookByPhoneTitle,
          text: [
            if (stop is ByPhoneStop && stop.off)
              words.patientAppBookOffText
            else
              words.patientAppBookByPhoneText,
            if (phone != null) phoneText(phone),
          ].join(' '),
        ),
        [call()],
      ),
    };
    return BookPage(foot: foot, children: [notice]);
  }
}
