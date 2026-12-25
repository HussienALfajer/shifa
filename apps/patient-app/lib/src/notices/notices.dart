import 'dart:async';

import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:patient_app/src/api/app_error.dart';
import 'package:patient_app/src/api/notice_tray.dart';
import 'package:patient_app/src/api/push.dart';
import 'package:patient_app/src/app/app_gate.dart';
import 'package:patient_app/src/app/appointment_changes.dart';
import 'package:patient_app/src/app/appointments.dart';
import 'package:patient_app/src/app/family.dart';
import 'package:patient_app/src/app/inbox.dart';
import 'package:patient_app/src/app/providers.dart';
import 'package:patient_app/src/app/session.dart';
import 'package:patient_app/src/app/this_phone.dart';
import 'package:patient_app/src/app/turn.dart';
import 'package:patient_app/src/data/appointments/appointment.dart';
import 'package:patient_app/src/data/appointments/turn.dart';
import 'package:patient_app/src/data/family/family_person.dart';
import 'package:patient_app/src/data/inbox/inbox.dart';
import 'package:patient_app/src/data/store/patient_store.dart';
import 'package:patient_app/src/data/store/store_part.dart';
import 'package:patient_app/src/l10n/generated/app_words.dart';
import 'package:patient_app/src/l10n/generated/app_words_ar.dart';
import 'package:patient_app/src/notices/notice_words.dart';
import 'package:patient_app/src/screens/when.dart';

/// Draws what the pushes bring.
final noticesProvider = Provider<Notices>(Notices.new);

/// See [noticesProvider]. A push names only which news there is; the words
/// come from the inbox, over the server's own plain ones (ADR-0038).
class Notices {
  /// Reads what it needs from [_ref].
  new(this._ref);

  final Ref _ref;

  /// The words, where there is no screen to take them from.
  static final AppWords words = AppWordsAr();

  /// The buttons of a reminder.
  static List<NoticeButton> get reminderButtons => [
    NoticeButton(words.patientAppNoticeConfirm, 'confirm'),
    NoticeButton(words.patientAppNoticeCancel, 'cancel'),
  ];

  static const _ofTurn = {'turn', 'turn_near', 'turn_called', 'leave_now'};

  NoticeTray get _tray => _ref.read(noticeTrayProvider);
  PatientStore? get _store => _ref.read(appGateProvider).store;

  /// A push arrived. [drawn] when the system shows the server's words of it
  /// already: it does so while the app is closed.
  Future<void> received(Push push, {required bool drawn}) async {
    if (_ref.read(sessionProvider) != SessionState.open) return;
    switch ((push.event, push.appointmentId, push.messageId)) {
      case ('turn', final id?, _):
        await _follow(id);
      case ('turn_over', final id?, _):
        await _over(id, _ofTurn);
      case (_, _, final id?):
        final told = _tell(id);
        await _news(push, id, drawn: drawn);
        await told;
    }
  }

  /// The clinic is told that it arrived, or it tries another way.
  Future<void> _tell(String messageId) async {
    try {
      await _ref.read(devicesRepositoryProvider).received([messageId]);
    } on AppError {
      // Once is enough: the other way is taken after two minutes.
    }
  }

  Future<void> _news(Push push, String id, {required bool drawn}) async {
    final line = await _line(id);
    final appointment = push.appointmentId;
    if (appointment != null) await _over(appointment, null, but: id);
    if (line != null) {
      await _tray.show(await _notice(line, push));
    } else if (!drawn) {
      final title = push.title;
      if (title == null) return;
      await _tray.show(
        Notice(tag: id, title: title, text: push.text ?? '', about: push),
      );
    }
    if (appointment != null) {
      _ref.read(appointmentChangesProvider).readAgain(appointment);
    }
  }

  /// The line [id] of the inbox, which is kept on the way.
  Future<InboxLine?> _line(String id) async {
    final Json page;
    try {
      page = await _ref.read(inboxRepositoryProvider).page();
      if (_ref.read(inboxProvider.exists)) {
        await _ref.read(inboxProvider.notifier).take(page);
      } else {
        await _store?.putDoc(
          const AccountPart(),
          InboxNotifier.keptAs,
          'all',
          page,
        );
      }
    } on Object {
      return null;
    }
    return InboxPage.fromJson(page).lines
        .where((line) => line.id == id)
        .firstOrNull;
  }

  Future<Notice> _notice(InboxLine line, Push push) async {
    final person = NoticePerson((await _family())?.person(line.personId));
    final said = words.notice(
      line,
      person,
      now: _ref.read(nowProvider)(),
      push: true,
    );
    final about = Push({
      ...push.data,
      'title': said.title,
      'text': said.text,
      'name': person.name,
      'personId': ?line.personId,
    });
    return Notice(
      tag: line.id,
      title: said.title,
      text: said.text,
      about: about,
      lasts: _lasts(line),
      buttons: switch (line.event) {
        InboxEvent.reminder || InboxEvent.reminderSoon
            when push.appointmentId != null && push.updatedAt != null =>
          reminderButtons,
        InboxEvent.moved => [
          NoticeButton.open(words.patientAppOpenAppointment),
        ],
        InboxEvent.near ||
        InboxEvent.called => [NoticeButton.open(words.patientAppOpenTurn)],
        InboxEvent.paper => [
          NoticeButton.open(words.patientAppNoticeOpenPaper),
        ],
        InboxEvent.newDevice => [
          NoticeButton.open(words.patientAppNoticeOpenDevices),
        ],
        _ => const [],
      },
    );
  }

  /// Until the appointment itself, for what only leads up to it.
  Duration? _lasts(InboxLine line) {
    final left = switch (line.event) {
      InboxEvent.reminder || InboxEvent.reminderSoon || InboxEvent.leaveNow =>
        line.startsAt?.difference(_ref.read(nowProvider)()),
      _ => null,
    };
    return left == null || left <= Duration.zero ? null : left;
  }

  /// The family as the phone knows it: names are not in a message.
  Future<Family?> _family() async {
    if (_ref.read(familyProvider.exists)) {
      final shown = _ref.read(familyProvider).value;
      if (shown != null) return shown;
    }
    final store = _store;
    if (store == null) return null;
    return await FamilyNotifier.keptIn(store);
  }

  /// Takes away what is shown of the appointment [id]: those of [events], or
  /// every one that a newer message makes old, [but] that one and the live
  /// turn.
  Future<void> _over(String id, Set<String>? events, {String? but}) async {
    for (final MapEntry(key: tag, value: about)
        in (await _tray.shown()).entries) {
      if (about.appointmentId != id || tag == but) continue;
      if (events?.contains(about.event) ?? about.event != 'turn') {
        await _tray.remove(tag);
      }
    }
  }

  static String _liveTag(String id) => 'turn_$id';

  /// The turn of the appointment [id] moved: one notification follows it in
  /// place, without a sound (improvement 1).
  Future<void> _follow(String id) async {
    final store = _store;
    if (store == null) return;
    if (await store.meta(ThisPhoneNotices.liveTurnName) == 'off') return;
    final Turn turn;
    try {
      final json = await _ref.read(appointmentsRepositoryProvider).turn(id);
      turn = Turn.fromJson(json);
      if (_ref.read(turnProvider(id).exists)) {
        await _ref.read(turnProvider(id).notifier).take(json);
      } else {
        await store.putDoc(const AccountPart(), TurnNotifier.keptAs, id, json);
      }
    } on Object {
      return;
    }
    // Called, or over: other notices say it.
    if (!turn.moving) return await _tray.remove(_liveTag(id));
    final item = await _appointment(store, id);
    if (item == null) return;
    await _tray.show(_live(id, turn, item, await _family()));
  }

  /// The appointment [id]: as the phone keeps it, or asked for.
  Future<Appointment?> _appointment(PatientStore store, String id) async {
    final kept = await keptAppointment(store, id);
    if (kept != null) return kept;
    try {
      return Appointment.fromJson(
        await _ref.read(appointmentsRepositoryProvider).one(id),
      );
    } on Object {
      return null;
    }
  }

  static Notice _live(String id, Turn turn, Appointment item, Family? family) {
    final name = item.givenName;
    final who = NoticePerson(family?.person(item.personId)).who;
    return Notice(
      tag: _liveTag(id),
      title: switch (turn.ahead) {
        null => words.patientAppNoticeTurnNow(named: 'yes', name: name),
        final ahead => words.patientAppNoticeTurnRunning(
          named: 'yes',
          name: name,
          ahead: '$ahead',
        ),
      },
      text: [
        if (turn.yours case final yours?)
          words.patientAppNoticeTurnNumber(who: who, number: '$yours'),
        switch (turn.now) {
          null => words.patientAppNoticeTurnNone,
          final now => words.patientAppNoticeTurnInside(number: '$now'),
        },
        if (turn.expectedAt case final at?)
          words.patientAppAround(time: words.clock(at)),
      ].join(' · '),
      about: Push({'event': 'turn', 'appointmentId': id}),
      quiet: true,
      stays: true,
      footing: [
        item.place.clinic,
        words.patientAppNoticeTurnRead(time: words.clock(turn.readAt)),
      ].join(' · '),
      progress: switch (turn.ahead) {
        null => null,
        final ahead => (10 - ahead).clamp(0, 10),
      },
    );
  }
}
