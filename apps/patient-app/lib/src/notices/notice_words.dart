import 'package:patient_app/src/data/family/family_person.dart';
import 'package:patient_app/src/data/inbox/inbox.dart';
import 'package:patient_app/src/l10n/generated/app_words.dart';
import 'package:patient_app/src/screens/when.dart';

/// Whom a message is about, as the words need it.
class NoticePerson {
  /// [person]; null of nobody in the family.
  const new(this.person);

  /// Who.
  final FamilyPerson? person;

  /// Their given name; empty without one.
  String get name => person?.name.given ?? '';

  /// `yes` when there is a name to say.
  String get named => person == null ? 'no' : 'yes';

  /// `f` or `m`.
  String get who => person?.female ?? false ? 'f' : 'm';
}

/// A message in words: what happened, then the rest. Never what kind a paper
/// is, nor a doctor's specialty: a screen may show it while it is locked.
typedef NoticeSaid = ({String title, String text});

/// What the inbox and the notifications say.
extension NoticeWords on AppWords {
  /// [line], about [of]; [push] when it is on the lock screen.
  NoticeSaid notice(
    InboxLine line,
    NoticePerson of, {
    required DateTime now,
    bool push = false,
  }) {
    final NoticePerson(:name, :named, :who) = of;
    final at = line.startsAt;
    final when = at == null ? null : exact(at);
    final number = line.number;
    final numbered = number == null
        ? null
        : patientAppTurnNumber(number: '$number');
    final expected = line.expectedAt ?? (number == null ? null : at);
    final (title, parts) = switch (line.event) {
      InboxEvent.booked when number != null => (
        patientAppNoticeNumber(named: named, name: name, number: '$number'),
        [if (expected != null) patientAppNoticeExpected(time: clock(expected))],
      ),
      InboxEvent.booked => (
        patientAppNoticeBooked(named: named, name: name),
        [when],
      ),
      InboxEvent.moved when push => (
        patientAppNoticeMovedPush(named: named, name: name),
        [if (when != null) patientAppNoticeMovedTo(when: when)],
      ),
      InboxEvent.moved => (
        patientAppNoticeMoved(named: named, name: name),
        [when],
      ),
      InboxEvent.cancelled => (
        patientAppNoticeCancelled(named: named, name: name),
        [when],
      ),
      InboxEvent.reminder => (
        patientAppNoticeReminder(
          // Of the day it was sent, not of the day it is read.
          day: at == null ? 'other' : dayKey(at, push ? now : line.at),
          named: named,
          name: name,
        ),
        [when],
      ),
      InboxEvent.reminderSoon => (
        patientAppNoticeSoon(named: named, name: name),
        [when],
      ),
      InboxEvent.delay => (
        switch (line.delayMinutes) {
          null || 0 => patientAppNoticeDelaySome(named: named, name: name),
          final late => patientAppNoticeDelay(
            named: named,
            name: name,
            minutes: patientAppMinutes(count: late),
          ),
        },
        [
          if (line.expectedAt case final expected?)
            patientAppNoticeExpected(time: clock(expected)),
        ],
      ),
      InboxEvent.delayCleared => (
        patientAppNoticeDelayOver(named: named, name: name),
        [patientAppNoticeDelayOverText],
      ),
      InboxEvent.followUp => (
        patientAppNoticeFollowUp(named: named, name: name),
        const <String?>[],
      ),
      InboxEvent.installment => (
        patientAppNoticeInstallment,
        [patientAppNoticeInstallmentText],
      ),
      InboxEvent.accepted => (
        patientAppNoticeAccepted(named: named, name: name),
        [when],
      ),
      InboxEvent.declined => (
        patientAppNoticeDeclined(named: named, name: name),
        [when],
      ),
      InboxEvent.unanswered => (
        patientAppNoticeUnanswered(named: named, name: name),
        [patientAppNoticeUnansweredText],
      ),
      InboxEvent.near => (
        patientAppNoticeNear(named: named, name: name),
        [
          if (line.ahead case final ahead?)
            patientAppNoticeNearText(who: who, count: ahead),
          numbered,
        ],
      ),
      InboxEvent.called => (
        switch (line.destination) {
          null => patientAppNoticeNear(named: named, name: name),
          final room => patientAppNoticeCalled(
            named: named,
            name: name,
            room: room,
          ),
        },
        [numbered],
      ),
      InboxEvent.turnBack => (
        patientAppNoticeBack(named: named, name: name),
        [numbered],
      ),
      InboxEvent.leaveNow => (
        patientAppNoticeLeave(named: named, name: name),
        [if (at != null) patientAppNoticeTurnAt(time: clock(at))],
      ),
      InboxEvent.paper => (patientAppNoticePaper, [name]),
      InboxEvent.access => (
        patientAppNoticeAccess,
        [patientAppNoticeAccessText],
      ),
      InboxEvent.chartPhone => (
        patientAppNoticeChartPhone(named: named, name: name),
        const <String?>[],
      ),
      InboxEvent.newDevice => (
        patientAppNoticeDevice,
        [patientAppNoticeDeviceText],
      ),
      InboxEvent.openingAsked => (
        patientAppNoticeOpening,
        [
          // Who reads the push has not opened the app; who reads the inbox has,
          // and that stopped what was asked.
          if (at != null)
            if (push)
              patientAppNoticeOpeningText(when: dated(at))
            else
              patientAppNoticeOpeningRead(when: dated(at)),
        ],
      ),
      InboxEvent.deletionAsked when at != null => (
        patientAppNoticeDeletion,
        [
          if (push)
            patientAppNoticeDeletionText(when: dated(at))
          else
            patientAppNoticeDeletionRead(when: dated(at)),
        ],
      ),
      InboxEvent.deletionAsked => (
        patientAppNoticeDeletionOn,
        [patientAppNoticeDeletionOnText],
      ),
    };
    return (
      title: title,
      text: [
        for (final part in [...parts, _clinic(line)])
          if (part != null && part.isNotEmpty) part,
      ].join(' · '),
    );
  }

  /// Not beside those that are about the account itself.
  static String? _clinic(InboxLine line) => switch (line.event) {
    InboxEvent.access ||
    InboxEvent.newDevice ||
    InboxEvent.openingAsked ||
    InboxEvent.deletionAsked => null,
    _ => line.clinic,
  };
}
