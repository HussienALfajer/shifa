import 'dart:async';
import 'dart:convert';
import 'dart:typed_data';

import 'package:dio/dio.dart';
import 'package:flutter/widgets.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:flutter_test/flutter_test.dart';
import 'package:patient_app/src/api/connection.dart';
import 'package:patient_app/src/api/turn_socket.dart';
import 'package:patient_app/src/app/app_gate.dart';
import 'package:patient_app/src/app/environment.dart';
import 'package:patient_app/src/app/links.dart';
import 'package:patient_app/src/app/patient_app.dart';
import 'package:patient_app/src/app/phone.dart';
import 'package:patient_app/src/app/phone_lock.dart';
import 'package:patient_app/src/app/providers.dart';
import 'package:patient_app/src/app/this_phone.dart';
import 'package:patient_app/src/app/turn.dart';
import 'package:patient_app/src/core/ids.dart';
import 'package:patient_app/src/data/devices/devices.dart';
import 'package:patient_app/src/data/pending/pending_queue.dart';
import 'package:patient_app/src/notices/behind.dart';
import 'package:patient_app/src/screens/turn/scanner.dart';

import 'device.dart';
import 'paper_device.dart';
import 'store.dart';

/// A server that answers what the test tells it to.
class FakeApi implements HttpClientAdapter {
  /// By path; a path without an answer is a 404 as from an older server.
  /// «/path?a=b» comes before «POST /path», and that before «/path».
  final answers = <String, (int, Object?)>{};

  /// No connection at all.
  bool offline = false;

  /// Requests that arrive and whose answer is lost on the way: «POST /path».
  final lost = <String>{};

  /// Holds every answer back until it completes.
  Completer<void>? hold;

  /// Every request, in order.
  final requests = <RequestOptions>[];

  /// The body last sent to [path] by [method], as the server reads it.
  Map<String, Object?> sent(String method, String path) {
    final request = requests.lastWhere(
      (request) => request.method == method && request.uri.path == path,
    );
    return jsonDecode(jsonEncode(request.data)) as Map<String, Object?>;
  }

  @override
  Future<ResponseBody> fetch(
    RequestOptions options,
    Stream<Uint8List>? requestStream,
    Future<void>? cancelFuture,
  ) async {
    requests.add(options);
    await hold?.future;
    if (offline) {
      throw DioException.connectionError(
        requestOptions: options,
        reason: 'offline',
      );
    }
    if (lost.contains('${options.method} ${options.uri.path}')) {
      throw DioException.receiveTimeout(
        timeout: Duration.zero,
        requestOptions: options,
      );
    }
    final (status, body) =
        answers['${options.uri.path}?${options.uri.query}'] ??
        answers['${options.method} ${options.uri.path}'] ??
        answers[options.uri.path] ??
        (
          404,
          {
            'error': {'code': 'not_found', 'message': 'x'},
          },
        );
    if (body is Uint8List) return ResponseBody.fromBytes(body, status);
    return ResponseBody.fromString(
      jsonEncode(body),
      status,
      headers: {
        'content-type': ['application/json'],
        'x-request-id': ['7f3a21c0-0000-4000-8000-000000000000'],
      },
    );
  }

  @override
  void close({bool force = false}) {}
}

/// The phone of a test.
class FakePhone implements Phone {
  /// A phone with [appVersion] installed.
  new({this.appVersion = '1.0.0', this.sdk = 34});

  @override
  final String appVersion;

  @override
  final int? sdk;

  @override
  final String model = 'Phone A1';

  @override
  String? brand = 'google';

  /// Whether it stops the app to save battery.
  BatteryUse batteryUse = BatteryUse.unknown;

  @override
  Future<BatteryUse> battery() async => batteryUse;

  @override
  Future<bool> openNoticeSettings() async {
    opened.add('notice-settings');
    return true;
  }

  /// Whether an app takes the links it opens, WhatsApp among them.
  bool opensLinks = true;

  /// Whether it has an app store.
  bool hasStore = true;

  /// What was opened.
  final opened = <String>[];

  @override
  Future<bool> openAppStore() async {
    if (hasStore) opened.add('store');
    return hasStore;
  }

  @override
  Future<bool> open(Uri url) async {
    if (opensLinks) opened.add('$url');
    return opensLinks;
  }

  /// What was offered to the calendar.
  final events = <CalendarEvent>[];

  @override
  Future<bool> addToCalendar(CalendarEvent event) async {
    events.add(event);
    return true;
  }

  /// How often it was told to erase the pushes that came.
  int pushesForgotten = 0;

  @override
  Future<void> forgetPushes() async => pushesForgotten += 1;

  @override
  Future<bool> openSettings() async {
    opened.add('settings');
    return true;
  }

  /// What was handed to other apps.
  final shared = <String>[];

  @override
  Future<bool> share(String text) async {
    shared.add(text);
    return true;
  }
}

/// A network the test joins and leaves.
class FakeNetwork implements NetworkChanges {
  final _changes = StreamController<bool>.broadcast();

  @override
  Stream<bool> get changes => _changes.stream;

  /// Joins or leaves.
  void joined(bool value) => _changes.add(value);
}

/// The live channel of a test.
class FakeSocket implements TurnSocket {
  /// The tokens it was opened with.
  final tokens = <String>[];
  var _signals = StreamController<void>.broadcast();

  Future<TurnSocket> open(Uri apiUrl, String path, String token) async {
    tokens.add(token);
    _signals = StreamController<void>.broadcast();
    return this;
  }

  /// A queue moved.
  void moved() => _signals.add(null);

  /// The line broke.
  Future<void> broke() => _signals.close();

  @override
  Stream<void> get signals => _signals.stream;

  @override
  Future<void> close() async {}
}

/// The camera of a test: sees what the test shows it.
class FakeScanner {
  /// Shows it a code.
  late ValueChanged<String> see;

  /// Whether the camera is refused, or broken when false; null: it works.
  bool? problem;

  Widget show({
    required ValueChanged<String> onCode,
    required ValueChanged<bool> onProblem,
  }) {
    see = onCode;
    if (problem case final refused?) {
      WidgetsBinding.instance.addPostFrameCallback((_) => onProblem(refused));
    }
    return const SizedBox.expand();
  }
}

/// The whole app on a fake phone, server and network, with a real store.
class TestApp {
  new({
    FakePhone? phone,
    PhoneStore? disk,
    this.handlers,
    this.signedIn = false,
  }) : phone = phone ?? FakePhone(),
       disk = disk ?? PhoneStore() {
    if (signedIn) this.disk.session.kept = testToken;
  }

  /// Whether an account is open on the phone from the start.
  final bool signedIn;

  final PhoneStore disk;
  final api = FakeApi();
  final network = FakeNetwork();
  final device = FakeDevice();
  final FakePhone phone;
  final socket = FakeSocket();
  final scanner = FakeScanner();
  final push = FakePush();
  final tray = FakeTray();
  final lock = FakeLock();
  final links = FakeLinks();

  /// The queue's handlers in place of the app's own.
  final Map<String, PendingHandler>? handlers;

  late final container = ProviderContainer(
    overrides: [
      environmentProvider.overrideWithValue(
        AppEnvironment(
          apiUrl: Uri.parse('https://api.example.invalid'),
          siteUrl: Uri.parse('https://site.example.invalid/app'),
        ),
      ),
      phoneProvider.overrideWithValue(phone),
      storeOpenerProvider.overrideWithValue(disk.opener),
      networkChangesProvider.overrideWithValue(network),
      nowProvider.overrideWithValue(disk.clock.now),
      sessionKeysProvider.overrideWithValue(disk.session),
      ...device.overrides,
      turnSocketProvider.overrideWithValue(socket.open),
      scannerProvider.overrideWithValue(scanner.show),
      pushServiceProvider.overrideWithValue(push),
      noticeTrayProvider.overrideWithValue(tray),
      phoneLockProvider.overrideWithValue(lock),
      siteLinksProvider.overrideWithValue(links),
      if (handlers case final handlers?)
        pendingHandlersProvider.overrideWithValue(handlers),
    ],
  );

  void _start() {
    container.read(dioProvider).httpClientAdapter = api;
    addTearDown(container.dispose);
    tray.behind = (act, about) => doBehind(container.read, {
      ...about.data,
      'work': act,
      'commandNow': newId(),
    });
  }

  /// Starts without a screen, until the gate has decided.
  Future<void> start() async {
    _start();
    container.listen(appGateProvider, (_, _) {});
    await settle();
  }

  /// Lets everything under way finish.
  Future<void> settle() => pumpEventQueue(times: 50);

  /// Starts on a phone of [size] with text at [textScale].
  Future<void> pump(
    WidgetTester tester, {
    Size size = const Size(390, 844),
    double textScale = 1,
    Brightness brightness = Brightness.light,
    String? at,
  }) async {
    tester.view.physicalSize = size;
    tester.view.devicePixelRatio = 1;
    tester.platformDispatcher.textScaleFactorTestValue = textScale;
    tester.platformDispatcher.platformBrightnessTestValue = brightness;
    addTearDown(tester.view.reset);
    addTearDown(tester.platformDispatcher.clearAllTestValues);
    _start();
    await tester.pumpWidget(
      UncontrolledProviderScope(
        // Another app of the same test starts anew.
        key: ObjectKey(this),
        container: container,
        child: PatientApp(initialLocation: at),
      ),
    );
    await settleScreen(tester);
  }

  /// Lets the store, the server and the screens finish.
  static Future<void> settleScreen(WidgetTester tester) async {
    for (var i = 0; i < 15; i++) {
      await tester.runAsync(pumpEventQueue);
      await tester.pump();
    }
    await tester.pumpAndSettle();
  }
}

/// The token of a phone that is signed in; plainly no real one.
final String testToken = 'T' * 43;

/// The path of the app's config.
const configPath = '/public/app-config';
