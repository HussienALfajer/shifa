import 'dart:async';

import 'package:firebase_core/firebase_core.dart';
import 'package:firebase_messaging/firebase_messaging.dart';
import 'package:flutter/foundation.dart';

/// What a push, or a notification drawn from one, says: which kind of news it
/// is and ids to open. No name, no time and no place come through the push
/// service (ADR-0038).
@immutable
class Push {
  /// Of [data].
  const new(this.data);

  /// Of what came from outside the app: Android hands it over from the push
  /// service or from a press, and another app could write such a press. Only
  /// what is known passes, and only in its own form.
  factory of(Map<String, Object?> data) => Push({
    for (final MapEntry(:key, value: form) in _forms.entries)
      if (data[key] case final String value
          when form == null || form.hasMatch(value))
        key: value,
  });

  static final _id = RegExp(r'^[0-9a-f]{8}(?:-[0-9a-f]{4}){3}-[0-9a-f]{12}$');
  static final _word = RegExp(r'^[a-z0-9][a-z0-9_-]{0,62}$');
  static final _time = RegExp(r'^\d{4}-\d\d-\d\dT[\d:.]{5,16}Z$');

  /// What a push carries.
  static final _sent = <String, RegExp>{
    'event': _word,
    'messageId': _id,
    'appointmentId': _id,
    'paperId': _id,
    'updatedAt': _time,
  };

  /// What a notice of ours carries: also the words of it, and what its
  /// buttons need.
  static final _forms = <String, RegExp?>{
    ..._sent,
    'title': null,
    'text': null,
    'name': null,
    'personId': _id,
    'command': _id,
    'until': _time,
    'again': _word,
    'clinic': _word,
    'doctor': _word,
    'branch': _word,
  };

  /// Everything in it.
  final Map<String, String> data;

  /// Which news: one of the inbox, `turn`, `turn_over` or `test`.
  String get event => data['event'] ?? '';

  /// The line in the inbox; null of silent news.
  String? get messageId => data['messageId'];

  /// The appointment it is about.
  String? get appointmentId => data['appointmentId'];

  /// The paper it is about.
  String? get paperId => data['paperId'];

  /// The appointment's version when it was sent.
  DateTime? get updatedAt => DateTime.tryParse(data['updatedAt'] ?? '');

  /// The server's own words, for when the inbox cannot be read.
  String? get title => data['title'];

  /// See [title].
  String? get text => data['text'];
}

/// The push service, as the app uses it.
abstract interface class PushService {
  /// Where push reaches this phone; null when it does not: no Google
  /// services, or a build without the keys.
  Future<String?> address();

  /// Another address, from now on.
  Stream<void> get moved;

  /// What arrives while the app is open: nothing is drawn by the system then.
  Stream<Push> get arrived;

  /// What the patient pressed among those the system drew.
  Stream<Push> get opened;

  /// The one that started the app.
  Future<Push?> startedBy();

  /// Nothing is sent to this phone any more.
  Future<void> forget();
}

/// Of a phone, or a build, that push does not reach.
class NoPush implements PushService {
  /// Nothing.
  const new();

  @override
  Future<String?> address() async => null;

  @override
  Stream<void> get moved => const Stream.empty();

  @override
  Stream<Push> get arrived => const Stream.empty();

  @override
  Stream<Push> get opened => const Stream.empty();

  @override
  Future<Push?> startedBy() async => null;

  @override
  Future<void> forget() async {}
}

/// Firebase Cloud Messaging.
class FirebasePush implements PushService {
  const new _(this._messaging);

  /// Starts it with the build's keys, which are given by `--dart-define` and
  /// are never in the repository (ADR-0026); [NoPush] without them.
  /// [onBehind] draws what arrives while the app is closed.
  static Future<PushService> start(BackgroundMessageHandler onBehind) async {
    const appId = String.fromEnvironment('SHIFA_FIREBASE_APP_ID');
    if (appId.isEmpty) return const NoPush();
    try {
      await Firebase.initializeApp(
        options: const FirebaseOptions(
          appId: appId,
          apiKey: String.fromEnvironment('SHIFA_FIREBASE_API_KEY'),
          messagingSenderId: String.fromEnvironment('SHIFA_FIREBASE_SENDER_ID'),
          projectId: String.fromEnvironment('SHIFA_FIREBASE_PROJECT_ID'),
        ),
      );
      FirebaseMessaging.onBackgroundMessage(onBehind);
      return FirebasePush._(FirebaseMessaging.instance);
    } on Object {
      // The app is whole without it: the inbox is read at each opening.
      return const NoPush();
    }
  }

  final FirebaseMessaging _messaging;

  @override
  Future<String?> address() async {
    try {
      // The server sends to the registration token (ADR-0038): sending to an
      // installation's id comes with a change there.
      // ignore: deprecated_member_use
      return await _messaging.getToken();
    } on Object {
      // No Google services, or they do not answer now.
      return null;
    }
  }

  @override
  // As [address].
  // ignore: deprecated_member_use
  Stream<void> get moved => _messaging.onTokenRefresh;

  @override
  Stream<Push> get arrived => FirebaseMessaging.onMessage.map(pushOf);

  @override
  Stream<Push> get opened => FirebaseMessaging.onMessageOpenedApp.map(pushOf);

  @override
  Future<Push?> startedBy() async {
    final message = await _messaging.getInitialMessage();
    return message == null ? null : pushOf(message);
  }

  @override
  Future<void> forget() async {
    try {
      // As [address].
      // ignore: deprecated_member_use
      await _messaging.deleteToken();
    } on Object {
      // Without a connection: the server's session is over in any case, and
      // the next address replaces this one.
    }
  }
}

/// What [message] says.
Push pushOf(RemoteMessage message) => Push.of({
  for (final key in Push._sent.keys) key: message.data[key],
  'title': message.notification?.title,
  'text': message.notification?.body,
});
