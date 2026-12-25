import 'package:flutter/services.dart';
import 'package:flutter/widgets.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:path_provider/path_provider.dart';
import 'package:patient_app/src/app/environment.dart';
import 'package:patient_app/src/app/patient_app.dart';
import 'package:patient_app/src/app/phone.dart';
import 'package:patient_app/src/app/providers.dart';
import 'package:patient_app/src/data/session/session_keys.dart';
import 'package:patient_app/src/data/store/store_key.dart';
import 'package:patient_app/src/data/store/store_opener.dart';
import 'package:shifa_ui/shifa_ui.dart';

Future<void> main() async {
  WidgetsFlutterBinding.ensureInitialized();
  registerShifaLicences();
  final environment = AppEnvironment.fromDefines();
  final (phone, directory, _) = await (
    ThisPhone.read(),
    getApplicationSupportDirectory(),
    SystemChrome.setEnabledSystemUIMode(SystemUiMode.edgeToEdge),
  ).wait;
  runApp(
    ProviderScope(
      overrides: [
        environmentProvider.overrideWithValue(environment),
        phoneProvider.overrideWithValue(phone),
        sessionKeysProvider.overrideWithValue(SecureSessionKeys()),
        storeOpenerProvider.overrideWithValue(
          StoreOpener(directory: directory, keys: SecureStoreKeys()),
        ),
      ],
      child: const PatientApp(),
    ),
  );
}
