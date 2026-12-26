import 'package:api_client_dart/api_client_dart.dart' as api;
import 'package:dio/dio.dart';
import 'package:flutter/foundation.dart';
import 'package:patient_app/src/api/answers.dart';
import 'package:patient_app/src/data/store/patient_store.dart';

/// What a message to the account is about.
enum InboxEvent {
  /// The clinic booked an appointment, or gave a number.
  booked('booked'),

  /// It moved it.
  moved('moved'),

  /// It called it off.
  cancelled('cancelled'),

  /// A day before.
  reminder('reminder'),

  /// Hours before.
  reminderSoon('reminder_soon'),

  /// The doctor is late.
  delay('delay'),

  /// No longer.
  delayCleared('delay_cleared'),

  /// Time to come back.
  followUp('follow_up'),

  /// Something is due.
  installment('installment'),

  /// A request was accepted.
  accepted('request_accepted'),

  /// Declined.
  declined('request_declined'),

  /// Not answered in time.
  unanswered('request_unanswered'),

  /// Few are before them.
  near('turn_near'),

  /// «تفضّل».
  called('turn_called'),

  /// The queue had stopped and goes on.
  turnBack('turn_back'),

  /// Time to leave the house.
  leaveNow('leave_now'),

  /// A new paper.
  paper('paper_ready'),

  /// Who sees the holder's file changed.
  access('access_changed'),

  /// The clinic changed a chart's phone.
  chartPhone('chart_phone_changed'),

  /// The account was opened on another phone.
  newDevice('new_device'),

  /// A new phone asks for the account, which opens to it at `startsAt`.
  openingAsked('opening_asked'),

  /// Its deletion was asked for: it may begin at `startsAt`, or has begun.
  deletionAsked('deletion_asked');

  new(this.key);

  /// The server's name.
  final String key;

  /// The one called [key]; null of one from a newer server.
  static InboxEvent? of(String? key) =>
      values.where((event) => event.key == key).firstOrNull;
}

/// What a line opens.
enum InboxTarget {
  /// An appointment.
  appointment,

  /// A paper.
  paper,

  /// A person of the family.
  person,

  /// «أجهزتي».
  devices,
}

/// One message to the account.
@immutable
class InboxLine {
  /// The message [id].
  const new({
    required this.id,
    required this.event,
    required this.at,
    this.personId,
    this.clinic,
    this.startsAt,
    this.number,
    this.ahead,
    this.expectedAt,
    this.delayMinutes,
    this.destination,
    this.onWhatsApp = false,
    this.target,
    this.targetId,
    this.read = false,
  });

  /// Reads the server's own JSON; null of an event this app does not know:
  /// the others are still shown.
  static InboxLine? tryParse(Json json) {
    final event = InboxEvent.of(json['event'] as String?);
    if (event == null) return null;
    final api.InboxItem item;
    try {
      item = api.InboxItem.fromJson(json);
    } on Object {
      return null;
    }
    final subject = item.subject;
    return InboxLine(
      id: item.id,
      event: event,
      at: item.at,
      personId: item.personId,
      clinic: item.clinicName,
      startsAt: subject?.startsAt,
      number: subject?.number,
      ahead: subject?.ahead,
      expectedAt: subject?.expectedAt,
      delayMinutes: subject?.delayMinutes,
      destination: subject?.destination,
      onWhatsApp: item.also.isNotEmpty,
      target: switch (item.target?.kind) {
        api.InboxTargetKind.appointment => InboxTarget.appointment,
        api.InboxTargetKind.paper => InboxTarget.paper,
        api.InboxTargetKind.person => InboxTarget.person,
        api.InboxTargetKind.devices => InboxTarget.devices,
        null => null,
      },
      targetId: item.target?.id,
      read: item.readAt != null,
    );
  }

  /// Its id: also that of its notification.
  final String id;

  /// What happened.
  final InboxEvent event;

  /// When it was sent.
  final DateTime at;

  /// Whom it is about.
  final String? personId;

  /// Which clinic.
  final String? clinic;

  /// The appointment's time.
  final DateTime? startsAt;

  /// The number.
  final int? number;

  /// How many were before them.
  final int? ahead;

  /// About when.
  final DateTime? expectedAt;

  /// How late.
  final int? delayMinutes;

  /// Where to go.
  final String? destination;

  /// Whether WhatsApp carried it too.
  final bool onWhatsApp;

  /// What it opens.
  final InboxTarget? target;

  /// Which one.
  final String? targetId;

  /// Whether it was read.
  final bool read;
}

/// A page of messages, the newest first.
@immutable
class InboxPage {
  /// The [lines].
  const new({required this.lines, required this.unread, this.cursor});

  /// Reads the server's own JSON, also as the store kept it.
  factory fromJson(Json json) => InboxPage(
    lines: [
      for (final item in json['items']! as List<Object?>)
        ?InboxLine.tryParse(item! as Json),
    ],
    cursor: json['nextCursor'] as String?,
    unread: json['unread']! as int,
  );

  /// The newest first.
  final List<InboxLine> lines;

  /// Where the next page starts; null after the last.
  final String? cursor;

  /// How many were not read, on every page.
  final int unread;
}

/// The inbox's requests.
class InboxRepository {
  /// Asks through [_api], and through [_dio] itself for the pages.
  const new(this._api, this._dio);

  final api.CoreClient _api;
  final Dio _dio;

  /// The page after [cursor], as the server sent it. Not through the
  /// generated client: one event of a newer server would lose the page.
  Future<Json> page({String? cursor}) => answerOf(
    _dio
        .get<Json>('/patient/inbox', queryParameters: {'cursor': ?cursor})
        .then((answer) => answer.data!),
  );

  /// Marks [ids] read, or everything.
  Future<void> read([List<String>? ids]) => answerOf(
    _api.patientInboxRead(
      body: ids == null
          ? const api.ReadInbox(all: true)
          : api.ReadInbox(ids: ids),
    ),
  );
}
