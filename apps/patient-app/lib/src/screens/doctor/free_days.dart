import 'package:flutter/widgets.dart';
import 'package:patient_app/src/core/clinic_time.dart';
import 'package:patient_app/src/core/phone_number.dart';
import 'package:patient_app/src/data/booking/booking_repository.dart';
import 'package:patient_app/src/data/doctors/free_time.dart';
import 'package:patient_app/src/l10n/generated/app_words.dart';
import 'package:patient_app/src/screens/page.dart';
import 'package:patient_app/src/screens/when.dart';
import 'package:patient_app/src/screens/words.dart';
import 'package:shifa_ui/shifa_ui.dart';

/// The days of a doctor and what is free on the one that is open.
class FreeDaysView extends StatelessWidget {
  /// Of [days], [open] first.
  const new({
    required this.days,
    required this.open,
    required this.now,
    required this.onDay,
    required this.onPick,
    this.picked,
    this.gone,
    this.big = false,
    super.key,
  });

  /// Whether a day's only number stands large, as what is about to be booked.
  final bool big;

  /// Which days.
  final List<FreeDay> days;

  /// The start of the day shown.
  final DateTime? open;

  /// The time.
  final DateTime now;

  /// Another day.
  final ValueChanged<FreeDay> onDay;

  /// A time or a number.
  final ValueChanged<Pick> onPick;

  /// The one chosen so far.
  final Pick? picked;

  /// A time somebody was quicker for: still shown, and not free.
  final DateTime? gone;

  @override
  Widget build(BuildContext context) {
    final words = context.words;
    final spacing = context.shifa.spacing;
    final at = days.indexWhere((day) => day.start == open);
    final day = at < 0 ? null : days[at];
    return Stacked(
      gap: spacing.space4,
      children: [
        ShifaDayBar(
          selected: at < 0 ? null : at,
          onSelected: (i) => onDay(days[i]),
          days: [
            for (final day in days)
              ShifaDay(
                weekday: words.weekday(day.start),
                number: '${clinicTime(day.start).day}',
                note: _note(words, day),
                open: day.open,
              ),
          ],
        ),
        if (day != null) ...[
          for (final (title, times) in _halves(words, day))
            ShifaTimeGrid(
              title: title,
              times: [
                for (final time in times)
                  (time: clockText(clinicTime(time)), open: time != gone),
              ],
              selected: switch (picked?.at) {
                final at? when times.contains(at) => clockText(clinicTime(at)),
                _ => null,
              },
              onSelected: (text) => onPick(
                Pick.time(
                  times.firstWhere((t) => clockText(clinicTime(t)) == text),
                ),
              ),
            ),
          if (big && onlyNumberOf(day) != null)
            NumberCard(onlyNumberOf(day)!)
          else
            for (final queue in day.numbers) _queue(words, queue),
        ],
      ],
    );
  }

  static String _note(AppWords words, FreeDay day) {
    if (day.closed) return words.patientAppDayClosed;
    if (!day.open) return words.patientAppDayFull;
    if (day.times.isNotEmpty) {
      return words.patientAppDayTimes(count: day.times.length);
    }
    final next = day.numbers.firstWhere((queue) => !queue.full);
    return words.patientAppDayNumber(number: ltr('${next.number}'));
  }

  /// The free times before and after noon, and the one that is gone.
  List<(String, List<DateTime>)> _halves(AppWords words, FreeDay day) {
    final gone = this.gone;
    final here = gone != null && clinicDayStart(gone) == day.start;
    final times = {...day.times, if (here) gone}.toList()..sort();
    bool early(DateTime at) => clinicTime(at).hour < 12;
    return [
      (words.patientAppMorning, times.where(early).toList()),
      (words.patientAppAfternoon, times.where((t) => !early(t)).toList()),
    ].where((half) => half.$2.isNotEmpty).toList();
  }

  Widget _queue(AppWords words, FreeNumber queue) {
    final number = queue.number;
    if (queue.full || number == null) {
      return ShifaNotice(
        tone: ShifaStatusTone.info,
        glyph: ShifaGlyphs.hourglass,
        title: words.patientAppNumbersFull,
        text: [
          if (queue.opensAt case final opens?)
            words.patientAppNumbersFullOpens(when: words.near(opens, now)),
          words.patientAppNumbersFullCall,
        ].join(' '),
      );
    }
    return ShifaOption(
      title: words.patientAppDayNumber(number: ltr('$number')),
      detail: numberLine(words, queue.expectedAt, queue.now),
      selected: picked?.shift == queue.shift,
      onSelected: () => onPick(pickOf(queue)),
    );
  }
}

/// The queue of [day] when a number in it is all there is to choose.
FreeNumber? onlyNumberOf(FreeDay day) {
  final open = day.numbers.where((queue) => !queue.full);
  return day.times.isEmpty && open.length == 1 ? open.single : null;
}

/// «رقمك 31»: the next number, large.
class NumberCard extends StatelessWidget {
  /// Of [queue].
  const new(this.queue, {super.key});

  /// Whose.
  final FreeNumber queue;

  @override
  Widget build(BuildContext context) {
    final words = context.words;
    final shifa = context.shifa;
    final line = numberLine(words, queue.expectedAt, queue.now);
    return ShifaCard(
      child: Stacked(
        gap: shifa.spacing.space2,
        children: [
          MergeSemantics(
            child: Column(
              children: [
                Say.quiet(words.patientAppNumberYours, centred: true),
                Text(
                  '${queue.number}',
                  style: shifa.typography.titleDisplay.copyWith(
                    color: shifa.colors.textDefault,
                    fontFeatures: shifa.typography.paragraphData.fontFeatures,
                  ),
                ),
              ],
            ),
          ),
          if (line != null) Say(line, centred: true),
          Say.small(words.patientAppNumberEstimate, centred: true),
        ],
      ),
    );
  }
}

/// The next number of [queue], as a pick.
Pick pickOf(FreeNumber queue) => Pick.number(
  queue.shift,
  number: queue.number,
  expectedAt: queue.expectedAt,
  now: queue.now,
);

/// «الوقت المتوقع نحو 11:50. الآن رقم 12.»
String? numberLine(AppWords words, DateTime? expectedAt, int? now) {
  if (expectedAt == null) return null;
  final time = words.clock(expectedAt);
  return now == null
      ? words.patientAppNumberExpected(time: time)
      : words.patientAppNumberExpectedNow(time: time, now: ltr('$now'));
}
