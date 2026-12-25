import 'dart:async';

import 'package:flutter/widgets.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:patient_app/src/api/app_error.dart';
import 'package:patient_app/src/app/booking.dart';
import 'package:patient_app/src/app/doctors.dart';
import 'package:patient_app/src/app/providers.dart';
import 'package:patient_app/src/core/clinic_time.dart';
import 'package:patient_app/src/data/booking/booking_repository.dart';
import 'package:patient_app/src/data/doctors/free_time.dart';
import 'package:patient_app/src/screens/book/book_parts.dart';
import 'package:patient_app/src/screens/doctor/doctor_parts.dart';
import 'package:patient_app/src/screens/doctor/doctor_words.dart';
import 'package:patient_app/src/screens/doctor/free_days.dart';
import 'package:patient_app/src/screens/loaded_view.dart';
import 'package:patient_app/src/screens/page.dart';
import 'package:patient_app/src/screens/pressing.dart';
import 'package:patient_app/src/screens/when.dart';
import 'package:patient_app/src/screens/words.dart';
import 'package:shifa_ui/shifa_ui.dart';

/// «د. سامر حداد · فرع الشهباء».
class _Whose extends ConsumerWidget {
  const new();

  @override
  Widget build(BuildContext context, WidgetRef ref) {
    final page = ref.watch(bookingProvider.select((state) => state.page))!;
    return Say.strong(
      context.words.clinicAt(page.doctor.name, page.branch?.name),
    );
  }
}

/// 1. The kind of visit; with a time tapped before, which of them fit it.
class TypeStep extends ConsumerStatefulWidget {
  /// The first step.
  const new({super.key});

  @override
  ConsumerState<TypeStep> createState() => _TypeStepState();
}

class _TypeStepState extends ConsumerState<TypeStep> with Pressing {
  @override
  Widget build(BuildContext context) {
    final words = context.words;
    final state = ref.watch(bookingProvider);
    final booking = ref.read(bookingProvider.notifier);
    final fitting = state.fitting;
    final tapped = fitting != null && state.pick != null;
    final phone = clinicPhoneOf(state);
    if (state.types.isEmpty) {
      return BookPage(
        foot: [
          if (phone != null)
            MainButton(
              words.patientAppCallClinic,
              () => dial(ref, phone),
              glyph: ShifaGlyphs.phone,
            ),
        ],
        children: [
          ShifaNotice(
            tone: ShifaStatusTone.info,
            glyph: ShifaGlyphs.phone,
            title: words.patientAppBookByPhoneTitle,
            text: words.patientAppTypesNone,
          ),
        ],
      );
    }
    return BookPage(
      step: 1,
      held: tapped,
      foot: [
        MainButton(
          words.patientAppContinue,
          state.typeId == null ? null : () => press(booking.typeChosen),
          busy: busy,
        ),
        if (tapped)
          MainButton.light(
            words.patientAppChangeTime,
            busy ? null : booking.otherTime,
          ),
      ],
      children: [
        if (tapped) const BookSummary() else const _Whose(),
        if (tapped) Say.heading(words.patientAppBookTypeAsk),
        Stacked(
          children: [
            for (final type in state.types)
              ShifaOption(
                title: type.name,
                detail: tapped && !fitting.contains(type.id)
                    ? '${words.patientAppMinutes(count: type.minutes)} · '
                          '${words.patientAppTypeNoFit}'
                    : words.typeLine(type),
                selected: type.id == state.typeId,
                onSelected: () => booking.chooseType(type.id),
              ),
          ],
        ),
      ],
    );
  }
}

/// 2. The time, or the number in the queue.
class TimeStep extends ConsumerStatefulWidget {
  /// The second step.
  const new({super.key});

  @override
  ConsumerState<TimeStep> createState() => _TimeStepState();
}

class _TimeStepState extends ConsumerState<TimeStep> with Pressing {
  DateTime? _day;

  /// The day shown: the one opened here, the pick's, or the first with room.
  FreeDay? _open(List<FreeDay> days, Pick? pick) {
    FreeDay? on(DateTime? start) =>
        days.where((day) => day.start == start).firstOrNull;
    final picked = switch (pick) {
      Pick(:final at?) => clinicDayStart(at),
      Pick(:final shift?) => clinicDayOf(shift.date),
      _ => null,
    };
    return on(_day) ?? on(picked) ?? days.where((day) => day.open).firstOrNull;
  }

  /// What going on would book: what is picked while it is free, or the only
  /// number of the day.
  static Pick? _now(FreeDay? day, Pick? pick) {
    if (day == null) return null;
    if (onlyNumberOf(day) case final queue?) return pickOf(queue);
    if (day.times.contains(pick?.at)) return pick;
    final queue = day.numbers
        .where((queue) => queue.shift == pick?.shift && !queue.full)
        .firstOrNull;
    return queue == null ? null : pickOf(queue);
  }

  @override
  Widget build(BuildContext context) {
    final words = context.words;
    final state = ref.watch(bookingProvider);
    final booking = ref.read(bookingProvider.notifier);
    final of = (at: state.at, typeId: state.typeId ?? '');
    final free = ref.watch(freeDaysProvider(of));
    final days = free.value?.days ?? const [];
    final whole = free.value?.whole ?? false;
    final day = _open(days, state.pick);
    final pick = _now(day, state.pick);
    final gone = state.stop is TakenStop ? state.pick?.at : null;
    final byNumber = pick?.isNumber ?? false;
    return BookPage(
      step: 2,
      byNumber: byNumber,
      foot: [
        if (day != null)
          MainButton(
            byNumber ? words.patientAppNumberTake : words.patientAppContinue,
            pick == null
                ? null
                : () {
                    booking.choose(pick);
                    unawaited(press(booking.timeChosen));
                  },
            busy: busy,
          ),
      ],
      children: [
        ..._stopped(state),
        const _Whose(),
        if (days.isEmpty && free.error != null && !free.isLoading)
          FailedNotice(
            error: AppError.from(free.error!),
            onRetry: () async => ref.invalidate(freeDaysProvider(of)),
          )
        else if (day == null && !whole)
          const Shapes(count: 2)
        else if (day == null)
          ShifaNotice(
            tone: ShifaStatusTone.info,
            glyph: ShifaGlyphs.calendar,
            title: words.patientAppDoctorFullTitle(count: days.length),
            text: words.patientAppDoctorFullText,
          )
        else ...[
          FreeDaysView(
            days: days,
            open: day.start,
            now: ref.read(nowProvider)(),
            picked: pick,
            gone: gone,
            big: true,
            onDay: (day) => setState(() => _day = day.start),
            onPick: booking.choose,
          ),
          if (byNumber) Say.quiet(words.patientAppNumberFromHome),
        ],
      ],
    );
  }

  List<Widget> _stopped(BookingState state) {
    final words = context.words;
    final now = ref.read(nowProvider)();
    switch (state.stop) {
      case TakenStop(:final nearest):
        final at = state.pick?.at;
        final next = nearest.firstOrNull?.at;
        return [
          ShifaNotice(
            tone: ShifaStatusTone.warning,
            glyph: ShifaGlyphs.clock,
            title: at == null
                ? words.patientAppTakenNumberTitle
                : words.patientAppTakenTitle(time: words.clock(at)),
            text: next == null
                ? words.patientAppTakenText
                : words.patientAppTakenNearest(
                    when:
                        at != null && clinicDayStart(at) == clinicDayStart(next)
                        ? words.clock(next)
                        : words.until(next, now),
                  ),
          ),
        ];
      case BusyStop():
        return [
          ShifaNotice(
            tone: ShifaStatusTone.warning,
            title: words.patientAppBookBusy,
          ),
        ];
      default:
        return const [];
    }
  }
}
