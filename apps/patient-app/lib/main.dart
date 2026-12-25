import 'package:flutter/services.dart';
import 'package:flutter/widgets.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:patient_app/src/app/launch.dart';
import 'package:patient_app/src/app/patient_app.dart';
import 'package:patient_app/src/core/quiet_errors.dart';
import 'package:shifa_ui/shifa_ui.dart';

Future<void> main() async {
  WidgetsFlutterBinding.ensureInitialized();
  quietErrors();
  registerShifaLicences();
  final (phone, _) = await (
    launch(),
    SystemChrome.setEnabledSystemUIMode(SystemUiMode.edgeToEdge),
  ).wait;
  runApp(ProviderScope(overrides: phone, child: const PatientApp()));
}
