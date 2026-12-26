import 'package:patient_app/src/core/clinic_time.dart';
import 'package:patient_app/src/core/phone_number.dart';
import 'package:patient_app/src/l10n/generated/app_words.dart';

const _weekdays = ['mon', 'tue', 'wed', 'thu', 'fri', 'sat', 'sun'];

/// `today`, `tomorrow` or `other`: how [at]'s day is called at [now].
String dayKey(DateTime at, DateTime now) =>
    switch (clinicDayStart(at).difference(clinicDayStart(now)).inDays) {
      0 => 'today',
      1 => 'tomorrow',
      _ => 'other',
    };

/// Times and days in words, always on the clinics' clock.
extension WhenWords on AppWords {
  /// «الخميس».
  String weekday(DateTime at) =>
      patientAppWeekday(day: _weekdays[clinicTime(at).weekday - 1]);

  /// «10:15».
  String clock(DateTime at) => ltr(clockText(clinicTime(at)));

  /// «24/12».
  String day(DateTime at) => ltr(dayText(clinicTime(at)));

  /// «اليوم 17:15», «غدًا 09:30», «الأحد 27/12».
  String near(DateTime at, DateTime now) => patientAppNearWhen(
    day: dayKey(at, now),
    weekday: weekday(at),
    date: day(at),
    time: clock(at),
  );

  /// [near], with its time on any day: «الأحد 27/12 · 10:45».
  String at(DateTime at, DateTime now) =>
      dayKey(at, now) == 'other' ? exact(at) : near(at, now);

  /// «06:15 غدًا»: a limit is one of the hour, whichever the day.
  String until(DateTime at, DateTime now) => patientAppUntilWhen(
    day: dayKey(at, now),
    weekday: weekday(at),
    date: day(at),
    time: clock(at),
  );

  /// «الخميس 24/12 · 10:15», without «غدًا».
  String exact(DateTime at) => '${weekday(at)} ${day(at)} · ${clock(at)}';

  /// «يوم الخميس 24/12 الساعة 11:14», inside a sentence.
  String dated(DateTime at) => patientAppNoticeWhen(
    weekday: weekday(at),
    date: day(at),
    time: clock(at),
  );

  /// «غدًا الساعة 11:00», inside a sentence; [dated] on another day.
  String said(DateTime at, DateTime now) => patientAppOpensWhen(
    day: dayKey(at, now),
    weekday: weekday(at),
    date: day(at),
    time: clock(at),
  );

  /// «اليوم 11:14», «أمس 18:00», «الأحد 20/12 · 20:14»: of what was.
  String past(DateTime at, DateTime now) =>
      switch (clinicDayStart(now).difference(clinicDayStart(at)).inDays) {
        0 => patientAppInboxTodayAt(time: clock(at)),
        1 => patientAppInboxYesterday(time: clock(at)),
        _ => exact(at),
      };

  /// «اليوم · رقم 31».
  String numberOn(DateTime at, int number, DateTime now) =>
      patientAppNumberToday(
        day: dayKey(at, now),
        weekday: weekday(at),
        date: day(at),
        number: ltr('$number'),
      );

  /// «اليوم · نحو 11:50».
  String around(DateTime at, DateTime now) => patientAppNumberAround(
    day: dayKey(at, now),
    weekday: weekday(at),
    date: day(at),
    time: clock(at),
  );
}

/// «غدًا الخميس 24/12 · 10:15», on the clinics' clock.
String appointmentWhen(AppWords words, DateTime startsAt, DateTime now) =>
    words.patientAppAppointmentWhen(
      day: dayKey(startsAt, now),
      weekday: _weekdays[clinicTime(startsAt).weekday - 1],
      date: words.day(startsAt),
      time: clockText(clinicTime(startsAt)),
    );
