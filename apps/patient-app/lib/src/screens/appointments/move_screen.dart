import 'dart:async';

import 'package:flutter/widgets.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:patient_app/src/api/app_error.dart';
import 'package:patient_app/src/app/appointment_changes.dart';
import 'package:patient_app/src/app/appointments.dart';
import 'package:patient_app/src/app/doctors.dart';
import 'package:patient_app/src/app/family.dart';
import 'package:patient_app/src/app/messages.dart';
import 'package:patient_app/src/app/providers.dart';
import 'package:patient_app/src/app/routes.dart';
import 'package:patient_app/src/core/ids.dart';
import 'package:patient_app/src/data/appointments/appointment.dart';
import 'package:patient_app/src/data/booking/booking_repository.dart';
import 'package:patient_app/src/data/doctors/free_time.dart';
import 'package:patient_app/src/l10n/generated/app_words.dart';
import 'package:patient_app/src/screens/appointments/appointment_words.dart';
import 'package:patient_app/src/screens/appointments/book_again.dart';
import 'package:patient_app/src/screens/doctor/free_days.dart';
import 'package:patient_app/src/screens/loaded_view.dart';
import 'package:patient_app/src/screens/page.dart';
import 'package:patient_app/src/screens/pressing.dart';
import 'package:patient_app/src/screens/when.dart';
import 'package:patient_app/src/screens/words.dart';
import 'package:shifa_ui/shifa_ui.dart';

/// «نقل الموعد»: another time with the same doctor; the present one stays
/// until the new one is set.
class MoveScreen extends ConsumerStatefulWidget {
  /// Of the appointment [id].
  const new(this.id, {super.key});

  /// Which.
  final String id;

  @override
  ConsumerState<MoveScreen> createState() => _MoveScreenState();
}

class _MoveScreenState extends ConsumerState<MoveScreen> with Pressing {
  DateTime? _day;
  DateTime? _to;

  /// Somebody was quicker for it.
  DateTime? _gone;

  /// One for each time asked for: a retry after a lost answer moves it once.
  String _moveId = newId();

  void _pick(DateTime? to) => setState(() {
    _to = to;
    _moveId = newId();
  });

  Future<void> _move(Appointment item, FreeTimeOf of, DateTime to) async {
    final words = context.words;
    final messages = ref.read(messageProvider.notifier);
    final changes = ref.read(appointmentChangesProvider);
    final who = whoOf(ref.read(familyProvider).value, item);
    final done = await press(
      () async {
        final json = await ref
            .read(appointmentsRepositoryProvider)
            .move(
              item.id,
              moveId: _moveId,
              startsAt: to,
              updatedAt: item.updatedAt,
            );
        await changes.took(json);
        // One that needs the clinic's approval shows so on the appointment.
        if (Appointment.fromJson(json).startsAt == to) {
          messages.say(
            Message(
              words.patientAppMovedSay(
                who: who,
                name: item.givenName,
                when: words.exact(to),
              ),
            ),
          );
        }
      },
      onError: (error) {
        // Read again, so that the next try is of the appointment as it is.
        if (isRefused(error, 'stale')) changes.readAgain(item.id);
        final text = _refusal(words, error);
        if (text == null) return false;
        messages.say(Message(text, tone: ShifaSnackbarTone.error));
        if (isRefused(error, 'slot_taken')) {
          _gone = to;
          _pick(null);
          ref.invalidate(freeDaysProvider(of));
        } else {
          changes.readAgain(item.id);
        }
        return true;
      },
    );
    if (done && mounted) {
      goBack(context, fallback: Routes.appointment(item.id));
    }
  }

  static String? _refusal(AppWords words, AppError error) => switch (error) {
    RefusedError(:final code) => switch (code) {
      'slot_taken' => words.patientAppMoveTaken,
      'overlaps_own' => words.patientAppMoveOverlaps,
      'too_late' => words.patientAppMoveLate,
      'moves_used' => words.patientAppMovesUsedText,
      'move_waiting' => words.patientAppMoveWaits,
      'online_off' ||
      'call_clinic' ||
      'not_movable' => words.patientAppMoveByPhone,
      _ => null,
    },
    _ => null,
  };

  @override
  Widget build(BuildContext context) {
    final words = context.words;
    final loaded = ref.watch(appointmentProvider(widget.id));
    return LoadedPage(
      title: words.patientAppMoveTitle,
      loaded: loaded,
      fallback: Routes.appointment(widget.id),
      onRetry: ref.read(appointmentProvider(widget.id).notifier).refresh,
      builder: (context, detail) => _choose(detail.appointment),
    );
  }

  Widget _choose(Appointment item) {
    final words = context.words;
    final now = ref.watch(nowProvider)();
    final at = doctorOf(item);
    final to = _to;
    final of = at == null ? null : (at: at, typeId: item.typeId);
    final free = of == null ? null : ref.watch(freeDaysProvider(of));
    // Only a time replaces a time: a number is given up and taken again.
    final days = [
      for (final day in free?.value?.days ?? const <FreeDay>[]) day.onlyTimes,
    ];
    final any = days.any((day) => day.open);
    return AppPage(
      title: words.patientAppMoveTitle,
      fallback: Routes.appointment(item.id),
      foot: [
        if (any && of != null)
          MainButton(
            to == null
                ? words.patientAppMovePick
                : words.patientAppMoveTo(when: words.exact(to)),
            to == null ? null : () => unawaited(_move(item, of, to)),
            busy: busy,
          ),
      ],
      children: [
        Say.quiet(
          words.patientAppMoveIntro(when: words.at(item.startsAt, now)),
        ),
        if (of == null || free?.value != null && !any)
          ShifaNotice(
            tone: ShifaStatusTone.info,
            glyph: ShifaGlyphs.phone,
            title: words.patientAppMoveNone,
          )
        else if (any)
          FreeDaysView(
            days: days,
            open: _day ?? days.where((day) => day.open).first.start,
            now: now,
            gone: _gone,
            picked: to == null ? null : Pick.time(to),
            onDay: (day) => setState(() => _day = day.start),
            onPick: (pick) => _pick(pick.at),
          )
        else if (free?.error case final error? when !free!.isLoading)
          FailedNotice(
            error: AppError.from(error),
            onRetry: () async => ref.invalidate(freeDaysProvider(of)),
          )
        else
          const Shapes(count: 2),
      ],
    );
  }
}
