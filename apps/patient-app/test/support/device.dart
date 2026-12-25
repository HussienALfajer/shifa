import 'dart:async';
import 'dart:convert';

import 'package:patient_app/src/api/notice_tag.dart';
import 'package:patient_app/src/api/notice_tray.dart';
import 'package:patient_app/src/api/push.dart';
import 'package:patient_app/src/app/links.dart';
import 'package:patient_app/src/app/phone_lock.dart';
import 'package:patient_app/src/data/devices/devices.dart';

/// The push service of a test: reaches the phone unless [token] is null.
class FakePush implements PushService {
  /// Where it reaches the phone; plainly no real one.
  String? token = 'push-${'T' * 20}';

  /// How often it was told to forget the phone.
  int forgotten = 0;

  /// What started the app.
  Push? start;

  final _arrived = StreamController<Push>.broadcast();
  final _opened = StreamController<Push>.broadcast();
  final _moved = StreamController<void>.broadcast();

  /// A push arrives while the app is open.
  void arrive(Map<String, String> data) => _arrived.add(Push(data));

  /// The patient presses one the system drew.
  void open(Map<String, String> data) => _opened.add(Push(data));

  /// The phone gets another address.
  void move(String to) {
    token = to;
    _moved.add(null);
  }

  @override
  Future<String?> address() async => token;

  @override
  Stream<void> get moved => _moved.stream;

  @override
  Stream<Push> get arrived => _arrived.stream;

  @override
  Stream<Push> get opened => _opened.stream;

  @override
  Future<Push?> startedBy() async => start;

  @override
  Future<void> forget() async {
    forgotten += 1;
    token = null;
  }
}

/// The links of the public site that a test opens.
class FakeLinks implements SiteLinks {
  /// The one that starts the app.
  Uri? start;

  late void Function(Uri link) _onLink;

  /// The patient presses [link] in another app.
  void open(String link) => _onLink(Uri.parse(link));

  @override
  Future<Uri?> startedBy() async => start;

  @override
  void listen(void Function(Uri link) onLink) => _onLink = onLink;
}

/// The notifications of a test's phone. As Android does, it says of what is
/// shown nothing but the tag, and knows the buttons by the number alone.
class FakeTray implements NoticeTray {
  /// What is shown, by the message's id, or by the event of silent news.
  Map<String, Notice> get notices => {
    for (final MapEntry(key: tag, value: notice) in _shown.entries)
      tag.messageId ?? tag.event: notice,
  };

  final _shown = <NoticeTag, Notice>{};

  /// What stands behind the buttons, by number: the last one drawn with it.
  final _pressed = <int, Push>{};

  /// The messages the system drew itself, before the app did.
  final systems = <String>{};

  /// Does what a button asks, as Android starts the app without a screen.
  late Future<void> Function(String act, Push about) behind;

  /// Everything that was drawn, in order.
  final drawn = <Notice>[];

  /// The one that counts down.
  Notice? counting;

  /// What the phone allows.
  TrayState allows = (allowed: true, channel: ChannelLevel.high);

  /// What the patient answers when they are asked.
  bool answer = true;

  /// How often they were asked.
  int asked = 0;

  late OnNotice _onOpen;

  /// What started the app.
  Push? start;

  /// Presses the button of [tag] that does [act], or the notice itself.
  void press(String tag, [String act = 'open']) {
    // Through the payload, as Android hands it back.
    final about = aboutOf(jsonEncode(_pressed[notices[tag]!.tag.id]!.data));
    if (act == 'open') return _onOpen(about);
    unawaited(behind(act, about));
  }

  /// Presses «تراجع» on the one that counts down.
  void undo() => unawaited(behind('undo', counting!.about));

  @override
  void listen(OnNotice onOpen) => _onOpen = onOpen;

  @override
  Future<Push?> startedBy() async => start;

  @override
  Future<TrayState> state() async => allows;

  @override
  Future<bool> ask() async {
    asked += 1;
    allows = (allowed: answer, channel: allows.channel);
    return answer;
  }

  @override
  Future<void> show(Notice notice) async {
    _shown[notice.tag] = notice;
    _pressed[notice.tag.id] = notice.about;
    drawn.add(notice);
    systems.remove(notice.tag.messageId);
  }

  @override
  Future<void> count(Notice notice) async => counting = notice;

  @override
  Future<void> uncount() async => counting = null;

  @override
  Future<void> remove(NoticeTag tag) async {
    _shown.remove(tag);
    systems.remove(tag.messageId);
  }

  @override
  Future<void> removeSystems(String messageId) async =>
      systems.remove(messageId);

  @override
  Future<List<NoticeTag>> shown() async => [
    for (final tag in _shown.keys) ?NoticeTag.tryParse('$tag'),
  ];

  @override
  Future<void> clear() async {
    _shown.clear();
    systems.clear();
    counting = null;
  }
}

/// The lock of a test's phone.
class FakeLock implements PhoneLock {
  /// Whether the phone has one.
  bool there = true;

  /// Whether the patient opens it.
  bool opens = true;

  /// How often it was asked for.
  int asked = 0;

  @override
  Future<bool> available() async => there;

  @override
  Future<bool> unlock(String reason) async {
    asked += 1;
    return opens;
  }
}
