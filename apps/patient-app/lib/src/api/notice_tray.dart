import 'dart:convert';

import 'package:flutter/foundation.dart';
import 'package:flutter/services.dart';
import 'package:flutter_local_notifications/flutter_local_notifications.dart';
import 'package:patient_app/src/api/push.dart';
import 'package:patient_app/src/data/devices/devices.dart';

/// A button of a notification.
@immutable
class NoticeButton {
  /// Does [act] behind the screen, which stays locked.
  const new(this.label, this.act) : opens = false;

  /// Opens the app, as a press on the notification does.
  const new open(this.label) : act = 'open', opens = true;

  /// Its words.
  final String label;

  /// What it is called when it is pressed.
  final String act;

  /// Whether the app opens.
  final bool opens;
}

/// A notification as the app draws it.
@immutable
class Notice {
  /// Titled [title], in place of any other with [tag].
  const new({
    required this.tag,
    required this.title,
    required this.text,
    required this.about,
    this.buttons = const [],
    this.quiet = false,
    this.stays = false,
    this.footing,
    this.progress,
    this.lasts,
  });

  /// Which one it is: the message's id, as the server's own copy has it.
  final String tag;

  /// Its first line.
  final String title;

  /// What it says.
  final String text;

  /// What it opens, and what its buttons need.
  final Push about;

  /// At most two.
  final List<NoticeButton> buttons;

  /// Neither rings nor shows at the top.
  final bool quiet;

  /// Follows something that goes on: not swiped away by a press.
  final bool stays;

  /// A small line beside the app's name.
  final String? footing;

  /// How far it is, of ten.
  final int? progress;

  /// After it the phone takes it away: a reminder of what is over is noise.
  final Duration? lasts;
}

/// What the phone lets the app show.
typedef TrayState = ({bool allowed, ChannelLevel channel});

/// Hears a press: [act] is `open` or a button's, [about] is the notice's.
typedef OnNotice = void Function(String act, Push about);

/// The phone's notifications.
abstract interface class NoticeTray {
  /// Hears the presses from now on.
  void listen(OnNotice onPress);

  /// The one that started the app.
  Future<Push?> startedBy();

  /// What the phone allows.
  Future<TrayState> state();

  /// Asks for the permission; false when it is refused, also for good.
  Future<bool> ask();

  /// Draws [notice].
  Future<void> show(Notice notice);

  /// Draws [notice] and keeps the app awake until [uncount]: for the seconds
  /// in which a press can be taken back.
  Future<void> count(Notice notice);

  /// The seconds are over.
  Future<void> uncount();

  /// Takes one away.
  Future<void> remove(String tag);

  /// What is shown now, by tag; one the system drew has nothing in it.
  Future<Map<String, Push>> shown();

  /// Takes everything away.
  Future<void> clear();
}

/// Android's, through flutter_local_notifications.
class AndroidTray implements NoticeTray {
  /// [_onBehind] hears a press while the app is closed.
  new(this._onBehind);

  final DidReceiveBackgroundNotificationResponseCallback _onBehind;
  final _plugin = AndroidFlutterLocalNotificationsPlugin();

  /// The channel the server names too.
  static const channelId = 'appointments';

  /// Every notice has this id, as the push service gives it, and its own tag.
  static const _id = 0;

  /// The one that counts cannot be 0, nor have a tag.
  static const _countId = 1;

  late String _channel;
  OnNotice? _onPress;

  @override
  void listen(OnNotice onPress) => _onPress = onPress;

  /// Makes the channel, called [channel] in the phone's settings.
  Future<void> prepare({required String channel}) async {
    _channel = channel;
    await _plugin.initialize(
      settings: const AndroidInitializationSettings('ic_notice'),
      onDidReceiveNotificationResponse: (press) =>
          _onPress?.call(actOf(press), aboutOf(press.payload)),
      onDidReceiveBackgroundNotificationResponse: _onBehind,
    );
    await _plugin.createNotificationChannel(
      AndroidNotificationChannel(
        channelId,
        channel,
        importance: Importance.high,
      ),
    );
  }

  @override
  Future<Push?> startedBy() async {
    final details = await _plugin.getNotificationAppLaunchDetails();
    if (details == null || !details.didNotificationLaunchApp) return null;
    final press = details.notificationResponse;
    return press == null ? null : aboutOf(press.payload);
  }

  @override
  Future<TrayState> state() async {
    final allowed = await _plugin.areNotificationsEnabled() ?? false;
    final channels = await _plugin.getNotificationChannels() ?? const [];
    final mine = channels.where((channel) => channel.id == channelId);
    return (
      allowed: allowed,
      channel: switch (mine.firstOrNull?.importance.value) {
        null || >= 4 => ChannelLevel.high,
        3 => ChannelLevel.normal,
        0 => ChannelLevel.off,
        _ => ChannelLevel.low,
      },
    );
  }

  @override
  Future<bool> ask() async =>
      await _plugin.requestNotificationsPermission() ?? false;

  @override
  Future<void> show(Notice notice) => _plugin.show(
    id: _id,
    title: notice.title,
    body: notice.text,
    payload: jsonEncode(notice.about.data),
    notificationDetails: _details(notice, tag: notice.tag),
  );

  @override
  Future<void> count(Notice notice) async {
    try {
      await _plugin.startForegroundService(
        id: _countId,
        title: notice.title,
        body: notice.text,
        payload: jsonEncode(notice.about.data),
        notificationDetails: _details(notice),
        startType: AndroidServiceStartType.startNotSticky,
      );
    } on PlatformException {
      // Android would not keep the app awake: the notice is drawn all the
      // same, and what was asked waits in the queue if the app is stopped.
      await _plugin.show(
        id: _countId,
        title: notice.title,
        body: notice.text,
        payload: jsonEncode(notice.about.data),
        notificationDetails: _details(notice),
      );
    }
  }

  @override
  Future<void> uncount() async {
    await _plugin.stopForegroundService();
    await _plugin.cancel(id: _countId);
  }

  @override
  Future<void> remove(String tag) => _plugin.cancel(id: _id, tag: tag);

  @override
  Future<Map<String, Push>> shown() async => {
    for (final notice in await _plugin.getActiveNotifications())
      ?notice.tag: aboutOf(notice.payload),
  };

  @override
  Future<void> clear() => _plugin.cancelAll();

  AndroidNotificationDetails _details(Notice notice, {String? tag}) =>
      AndroidNotificationDetails(
        channelId,
        _channel,
        importance: Importance.high,
        priority: Priority.high,
        tag: tag,
        silent: notice.quiet,
        // Redrawn in place it does not ring again.
        onlyAlertOnce: true,
        ongoing: notice.stays,
        autoCancel: !notice.stays,
        subText: notice.footing,
        styleInformation: BigTextStyleInformation(notice.text),
        showProgress: notice.progress != null,
        maxProgress: 10,
        progress: notice.progress ?? 0,
        timeoutAfter: notice.lasts?.inMilliseconds,
        actions: [
          for (final button in notice.buttons)
            AndroidNotificationAction(
              button.act,
              button.label,
              showsUserInterface: button.opens,
              // What it does draws the next one in its place.
              cancelNotification: button.opens,
            ),
        ],
      );
}

/// What was pressed: a button, or the notice itself.
String actOf(NotificationResponse press) => press.actionId ?? 'open';

/// What the notice with [payload] is about.
Push aboutOf(String? payload) {
  try {
    return Push.of(jsonDecode(payload!) as Map<String, Object?>);
  } on Object {
    return const Push({});
  }
}
