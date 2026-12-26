// Small values: versions, the config, the clinics' clock, kept appointments.
import 'package:flutter_test/flutter_test.dart';
import 'package:patient_app/src/app/turn.dart';
import 'package:patient_app/src/core/clinic_time.dart';
import 'package:patient_app/src/data/appointments/saved_appointment.dart';
import 'package:patient_app/src/data/config/app_config.dart';
import 'package:patient_app/src/data/config/app_version.dart';
import 'package:patient_app/src/data/store/patient_store.dart';
import 'package:patient_app/src/l10n/generated/app_words_ar.dart';
import 'package:patient_app/src/screens/when.dart';

AppVersion v(String text) => AppVersion.tryParse(text)!;

void main() {
  group('a version', () {
    test('is compared number by number', () {
      expect(v('1.9.0') < v('1.10.0'), isTrue);
      expect(v('2.0.0') < v('1.99.99'), isFalse);
      expect(v('1.2') < v('1.2.0'), isFalse);
      expect(v('1.2.3+45'), v('1.2.3'));
    });

    test('anything else is none', () {
      for (final text in ['', '1', 'v1.2', '1.2.x', '1.2.3.4', '-1.0.0']) {
        expect(AppVersion.tryParse(text), isNull, reason: text);
      }
    });
  });

  group("the app's config", () {
    test('what cannot be read limits nothing', () {
      final config = AppConfig.fromJson(const {
        'oldest': 7,
        'latest': 'new',
        'maintenanceUntil': 'soon',
        'minSdk': '30',
        'later': true,
      });
      expect(config.oldest, isNull);
      expect(config.latest, isNull);
      expect(config.maintenanceUntil, isNull);
      expect(config.minSdk, isNull);
      expect(config.toJson(), isEmpty);
    });

    test('is kept as it was read', () {
      const json = {
        'oldest': '1.2.0',
        'latest': '1.4.0',
        'maintenanceUntil': '2026-12-24T10:00:00.000Z',
        'supportPhone': '+000',
        'minSdk': 26,
      };
      expect(AppConfig.fromJson(json).toJson(), json);
    });
  });

  test("the clinics' day begins at 21:00 UTC", () {
    expect(
      clinicDayStart(DateTime.utc(2026, 12, 23, 21, 30)),
      DateTime.utc(2026, 12, 23, 21),
    );
    expect(
      clinicDayStart(DateTime.utc(2026, 12, 23, 20, 59)),
      DateTime.utc(2026, 12, 22, 21),
    );
    expect(dateText(clinicTime(DateTime.utc(2026, 12, 31, 22))), '1/1/2027');
  });

  group("a turn that was kept is of the clinics' own day", () {
    // Hours of the clinics: 20:30 there is 17:30 UTC.
    DateTime at(int day, int hour, int minute) =>
        DateTime.utc(2026, 12, day, hour, minute).subtract(clinicOffset);
    bool shown(DateTime saved, DateTime now) => TurnNotifier.isToday(
      StoredDoc(id: 'a', body: const {}, savedAt: saved),
      now,
    );

    test('tonight it stays until midnight', () {
      final saved = at(23, 20, 30);
      expect(shown(saved, at(23, 21, 5)), isTrue);
      expect(shown(saved, at(23, 21, 40)), isTrue);
      expect(shown(saved, at(23, 23, 59)), isTrue);
      expect(shown(saved, at(24, 0, 1)), isFalse);
    });

    test('of yesterday evening it is over in the morning', () {
      for (final saved in [at(22, 20, 30), at(22, 21, 5), at(22, 21, 40)]) {
        expect(shown(saved, at(23, 9, 0)), isFalse, reason: '$saved');
      }
    });
  });

  group('kept appointments', () {
    SavedAppointment at(String id, DateTime startsAt) => SavedAppointment(
      id: id,
      startsAt: startsAt,
      person: 'p',
      doctor: 'd',
      place: 'c',
      status: SavedAppointmentStatus.waiting,
    );
    StoredDoc doc(SavedAppointment a, DateTime savedAt) =>
        StoredDoc(id: a.id, body: a.toJson(), savedAt: savedAt);

    test('the nearest first, none that is over, the oldest reading named', () {
      final from = DateTime.utc(2026, 12, 24);
      final saved = savedAppointmentsOf([
        doc(at('later', DateTime.utc(2026, 12, 30)), DateTime.utc(2026, 12, 2)),
        doc(at('over', DateTime.utc(2026, 12, 20)), DateTime.utc(2026, 11)),
        doc(at('next', DateTime.utc(2026, 12, 25)), DateTime.utc(2026, 12, 3)),
        StoredDoc(id: 'bad', body: const {'startsAt': 'x'}, savedAt: from),
      ], from: from);
      expect([for (final a in saved.items) a.id], ['next', 'later']);
      expect(saved.savedAt, DateTime.utc(2026, 12, 2));
      expect(saved.items.first.status, SavedAppointmentStatus.waiting);
    });

    test('a status from a newer version is read as booked', () {
      final json = at('a', DateTime.utc(2026))..toJson();
      expect(
        SavedAppointment.tryParse('a', {
          ...json.toJson(),
          'status': 'new',
        })!.status,
        SavedAppointmentStatus.booked,
      );
    });

    test('its time in words, by the day it is there', () {
      final words = AppWordsAr();
      final now = DateTime.utc(2026, 12, 23, 9);
      String text(DateTime at) => appointmentWhen(
        words,
        at,
        now,
      ).replaceAll(RegExp('[\u2066\u2069]'), '');
      expect(
        text(DateTime.utc(2026, 12, 23, 15)),
        'اليوم الأربعاء 23/12 · 18:00',
      );
      expect(
        text(DateTime.utc(2026, 12, 24, 7, 15)),
        'غدًا الخميس 24/12 · 10:15',
      );
      // 22:30 in London is already the next day there.
      expect(text(DateTime.utc(2026, 12, 24, 22, 30)), 'الجمعة 25/12 · 01:30');
      expect(text(DateTime.utc(2026, 12, 27, 7)), 'الأحد 27/12 · 10:00');
    });
  });
}
