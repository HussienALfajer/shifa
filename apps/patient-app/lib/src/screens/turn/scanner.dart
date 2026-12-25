import 'package:flutter/widgets.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:mobile_scanner/mobile_scanner.dart';

/// Makes the camera's picture: [onCode] with what a code says, [onProblem]
/// when the camera cannot be used, with whether the patient refused it.
typedef MakeScanner = Widget Function({
  required ValueChanged<String> onCode,
  required ValueChanged<bool> onProblem,
});

/// The camera; a test gives its own.
final scannerProvider = Provider<MakeScanner>(
  (_) =>
      ({required onCode, required onProblem}) =>
          CameraScanner(onCode: onCode, onProblem: onProblem),
);

/// The back camera, looking for a QR code. No picture is kept.
class CameraScanner extends StatefulWidget {
  /// Tells [onCode] and [onProblem].
  const new({required this.onCode, required this.onProblem, super.key});

  /// A code was read.
  final ValueChanged<String> onCode;

  /// No picture; true when the patient refused the camera.
  final ValueChanged<bool> onProblem;

  @override
  State<CameraScanner> createState() => _CameraScannerState();
}

class _CameraScannerState extends State<CameraScanner> {
  final _camera = MobileScannerController(
    formats: const [BarcodeFormat.qrCode],
  );
  bool _told = false;

  void _problem(MobileScannerException error) {
    if (_told) return;
    _told = true;
    final refused = error.errorCode == MobileScannerErrorCode.permissionDenied;
    WidgetsBinding.instance.addPostFrameCallback((_) {
      if (mounted) widget.onProblem(refused);
    });
  }

  @override
  void dispose() {
    _camera.dispose().ignore();
    super.dispose();
  }

  @override
  Widget build(BuildContext context) => MobileScanner(
    controller: _camera,
    errorBuilder: (_, error) {
      _problem(error);
      return const SizedBox.expand();
    },
    onDetect: (seen) {
      final code = seen.barcodes.firstOrNull?.rawValue;
      if (code != null && code.isNotEmpty) widget.onCode(code);
    },
  );
}
