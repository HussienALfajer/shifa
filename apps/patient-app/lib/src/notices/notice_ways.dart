import 'package:patient_app/src/api/push.dart';
import 'package:patient_app/src/app/routes.dart';
import 'package:patient_app/src/data/inbox/inbox.dart';

/// Where a line of the inbox leads; null when there is nothing to open.
String? wayOf(InboxLine line) => switch ((line.target, line.targetId)) {
  (InboxTarget.appointment, final id?) =>
    _ofTurn(line.event) ? Routes.turn(id) : Routes.appointment(id),
  (InboxTarget.paper, final id?) => Routes.paper(id),
  (InboxTarget.person, _) when line.event == InboxEvent.access =>
    Routes.viewers,
  (InboxTarget.person, final id?) => Routes.person(id),
  (InboxTarget.devices, _) => Routes.devices,
  _ => null,
};

/// Where a notification leads, from its ids alone: the inbox when it names
/// nothing to open.
String wayOfPush(Push push) {
  final event = InboxEvent.of(push.event);
  // Over «أُلغي الموعد»: the doctor it was with, or the search.
  if (push.data['again'] != null) {
    return switch ((push.data['clinic'], push.data['doctor'])) {
      (final clinic?, final doctor?) => Routes.doctor(
        clinic,
        doctor,
        branch: push.data['branch'],
      ),
      _ => Routes.search,
    };
  }
  if (push.appointmentId case final id?) {
    final live = push.event == 'turn' || (event != null && _ofTurn(event));
    return live ? Routes.turn(id) : Routes.appointment(id);
  }
  if (push.paperId case final id?) return Routes.paper(id);
  return switch (event) {
    InboxEvent.newDevice => Routes.devices,
    InboxEvent.access => Routes.viewers,
    null when push.event == 'test' => Routes.notices,
    _ => Routes.inbox,
  };
}

bool _ofTurn(InboxEvent event) => switch (event) {
  InboxEvent.near ||
  InboxEvent.called ||
  InboxEvent.turnBack ||
  InboxEvent.leaveNow ||
  InboxEvent.delay ||
  InboxEvent.delayCleared => true,
  _ => false,
};
