import 'package:api_client_dart/api_client_dart.dart';
import 'package:dio/dio.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:patient_app/src/api/api_client.dart';
import 'package:patient_app/src/api/api_credentials.dart';
import 'package:patient_app/src/api/api_signals.dart';
import 'package:patient_app/src/api/connection.dart';
import 'package:patient_app/src/app/appointment_changes.dart';
import 'package:patient_app/src/app/environment.dart';
import 'package:patient_app/src/app/health.dart';
import 'package:patient_app/src/app/phone.dart';
import 'package:patient_app/src/core/now.dart';
import 'package:patient_app/src/data/config/app_config_service.dart';
import 'package:patient_app/src/data/pending/pending_queue.dart';
import 'package:patient_app/src/data/session/session_keys.dart';
import 'package:patient_app/src/data/store/store_opener.dart';

Never _given() => throw UnimplementedError('given in main() and in tests');

/// Where the app talks to.
final environmentProvider = Provider<AppEnvironment>((_) => _given());

/// The phone and this installation.
final phoneProvider = Provider<Phone>((_) => _given());

/// Opens and destroys the store.
final storeOpenerProvider = Provider<StoreOpener>((_) => _given());

/// The phone's network.
final networkChangesProvider = Provider<NetworkChanges>(
  (_) => const PhoneNetworkChanges(),
);

/// The time.
final nowProvider = Provider<Now>((_) => systemNow);

/// What the answers say about more than their own screen.
final apiSignalsProvider = Provider<ApiSignals>((ref) {
  final signals = ApiSignals();
  ref.onDispose(signals.close);
  return signals;
});

/// The keystore's part of the session.
final sessionKeysProvider = Provider<SessionKeys>((_) => _given());

/// Who asks, for the one HTTP client.
final apiCredentialsProvider = Provider<ApiCredentials>(
  (_) => ApiCredentials(),
);

/// The one HTTP client.
final dioProvider = Provider<Dio>((ref) {
  final dio = buildDio(
    credentials: ref.watch(apiCredentialsProvider),
    apiUrl: ref.watch(environmentProvider).apiUrl,
    version: ref.watch(phoneProvider).appVersion,
    signals: ref.watch(apiSignalsProvider),
  );
  ref.onDispose(dio.close);
  return dio;
});

/// The API, generated from its contract (ADR-0013). Repositories use it and
/// turn its models into the app's own.
final shifaApiProvider = Provider<ShifaApi>(
  (ref) => ShifaApi(ref.watch(dioProvider)),
);

/// Asks what the server says about the app.
final appConfigServiceProvider = Provider<AppConfigService>(
  (ref) => AppConfigService(
    ref.watch(dioProvider),
    ref.watch(phoneProvider).appVersion,
  ),
);

/// Who sends each kind of waiting write. The slice that brings a kind adds
/// its handler here.
final pendingHandlersProvider = Provider<Map<String, PendingHandler>>(
  (ref) => {
    ...appointmentHandlers(ref),
    healthSaveKind: healthSaveHandler(ref),
  },
);
