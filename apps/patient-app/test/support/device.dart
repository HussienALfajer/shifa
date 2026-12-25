import 'dart:async';

import 'package:patient_app/src/api/notice_tray.dart';
import 'package:patient_app/src/api/push.dart';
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

/// The notifications of a test's phone.
class FakeTray implements NoticeTray {
  /// What is shown, by tag.
  final notices = <String, Notice>{};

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

  late OnNotice _onPress;

  /// What started the app.
  Push? start;

  /// Presses the button of [tag] that does [act], or the notice itself.
  void press(String tag, [String act = 'open']) =>
      _onPress(act, notices[tag]!.about);

  /// Presses «تراجع» on the one that counts down.
  void undo() => _onPress('undo', counting!.about);

  @override
  void listen(OnNotice onPress) => _onPress = onPress;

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
    notices[notice.tag] = notice;
    drawn.add(notice);
  }

  @override
  Future<void> count(Notice notice) async => counting = notice;

  @override
  Future<void> uncount() async => counting = null;

  @override
  Future<void> remove(String tag) async => notices.remove(tag);

  @override
  Future<Map<String, Push>> shown() async => {
    for (final MapEntry(:key, :value) in notices.entries) key: value.about,
  };

  @override
  Future<void> clear() async {
    notices.clear();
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
