// What Android and other apps can hand back to the app: a tag, a payload, a
// link. None of it opens or does what it should not (slice A-11b-05).
import 'package:flutter_test/flutter_test.dart';
import 'package:patient_app/src/api/notice_tag.dart';
import 'package:patient_app/src/api/push.dart';
import 'package:patient_app/src/app/links.dart';
import 'package:patient_app/src/notices/notice_ways.dart';

import '../support/app.dart';
import '../support/doctor_answers.dart';
import '../support/settings_answers.dart';
import '../support/visit_answers.dart';

void main() {
  NoticeTag tag(int n) => NoticeTag(
    event: 'reminder',
    appointmentId: salmaNext,
    messageId: messageOf(n),
  );

  test('every notice has its own number, the same at every start', () {
    final ids = {for (var n = 0; n < 99; n++) tag(n).id};
    expect(ids, hasLength(99));
    // Asked again elsewhere: a number that changed would lose its buttons.
    expect(tag(7).id, NoticeTag.tryParse('${tag(7)}')!.id);
    for (final id in ids) {
      expect(id, inInclusiveRange(2, (1 << 27) - 1));
    }
  });

  test('a tag comes back whole, and the system’s own is none', () {
    final live = NoticeTag.of(
      const Push({'event': 'turn', 'appointmentId': reemToday}),
    );
    expect(NoticeTag.tryParse('$live'), live);
    expect(live.messageId, isNull);
    expect(NoticeTag.tryParse(messageOf(7)), isNull);
    expect(NoticeTag.tryParse(null), isNull);
  });

  test('what comes from outside passes only in its own form', () {
    final push = Push.of(const {
      'event': 'reminder',
      'messageId': '../account/delete',
      'appointmentId': salmaNext,
      'updatedAt': 'yesterday',
      'to': '/account/delete',
      'clinic': '../x',
      'title': 'موعد',
      'number': 7,
    });
    expect(push.data, {
      'event': 'reminder',
      'appointmentId': salmaNext,
      'title': 'موعد',
    });
  });

  test('«احجز موعدًا آخر» leads to the doctor it was with', () {
    expect(
      wayOfPush(
        const Push({
          'event': 'reminder',
          'appointmentId': salmaNext,
          'again': 'yes',
          'clinic': 'najjar',
          'doctor': 'dr-2',
        }),
      ),
      '/doctor/najjar/dr-2',
    );
    expect(wayOfPush(const Push({'again': 'yes'})), '/search');
  });

  group('a link of the public site', () {
    final site = Uri.parse('https://site.example.invalid');
    String? way(String link) => wayOfLink(Uri.parse(link), site);

    test('opens the clinic or its doctor', () {
      expect(way('https://najjar.site.example.invalid/'), '/clinic/najjar');
      expect(
        way('https://najjar.site.example.invalid/dr-2?branch=azaz'),
        '/doctor/najjar/dr-2?branch=azaz',
      );
      expect(
        way('https://najjar.site.example.invalid/privacy'),
        '/clinic/najjar',
      );
    });

    test('of anywhere else opens nothing', () {
      for (final link in [
        'https://site.example.invalid/dr-2',
        'https://najjar.example.invalid/dr-2',
        'http://najjar.site.example.invalid/dr-2',
        'https://a.b.site.example.invalid/',
        'https://site.example.invalid.evil.invalid/',
        'shifa:/account/delete',
      ]) {
        expect(way(link), isNull, reason: link);
      }
    });

    testWidgets('opens over the app that runs', (tester) async {
      final app = doctorsApp();
      await app.pump(tester);
      app.links.open('https://$najjarAddress.site.example.invalid/samer');
      await TestApp.settleScreen(tester);
      expect(find.textContaining('سامر'), findsWidgets);
    });
  });
}
