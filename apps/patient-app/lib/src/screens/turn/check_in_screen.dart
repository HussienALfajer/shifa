import 'dart:async';

import 'package:flutter/services.dart';
import 'package:flutter/widgets.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:go_router/go_router.dart';
import 'package:patient_app/src/api/app_error.dart';
import 'package:patient_app/src/app/appointment_changes.dart';
import 'package:patient_app/src/app/appointments.dart';
import 'package:patient_app/src/app/messages.dart';
import 'package:patient_app/src/app/providers.dart';
import 'package:patient_app/src/app/routes.dart';
import 'package:patient_app/src/core/ids.dart';
import 'package:patient_app/src/core/phone_number.dart';
import 'package:patient_app/src/data/appointments/appointment.dart';
import 'package:patient_app/src/screens/page.dart';
import 'package:patient_app/src/screens/pressing.dart';
import 'package:patient_app/src/screens/turn/check_in_refused.dart';
import 'package:patient_app/src/screens/turn/scanner.dart';
import 'package:patient_app/src/screens/when.dart';
import 'package:patient_app/src/screens/words.dart';
import 'package:shifa_ui/shifa_ui.dart';

enum _Step { scan, camera, type, who, refused }

/// «سجّل وصولك»: by the code on the waiting room's screen, scanned or typed
/// (board `A11bLive`).
class CheckInScreen extends ConsumerStatefulWidget {
  /// Arriving, from the turn of the appointment [id].
  const new(this.id, {super.key});

  /// Which appointment it was opened from.
  final String id;

  /// How many letters and digits a typed code has.
  static const codeLength = 4;

  @override
  ConsumerState<CheckInScreen> createState() => _CheckInScreenState();
}

class _CheckInScreenState extends ConsumerState<CheckInScreen> with Pressing {
  final _typed = TextEditingController();
  _Step _step = _Step.scan;

  /// The camera was refused, not broken.
  bool _denied = true;

  /// Refused once more after being asked: only Android's settings help.
  bool _forGood = false;

  /// What was scanned or typed last.
  String _code = '';
  bool _short = false;
  List<Appointment> _choose = const [];
  final _arrived = <String>{};
  late RefusedError _refused;

  @override
  void dispose() {
    _typed.dispose();
    super.dispose();
  }

  void _to(_Step step) => setState(() => _step = step);

  Future<void> _send(String code, {List<String>? whom}) async {
    if (busy) return;
    _code = code;
    final words = context.words;
    final messages = ref.read(messageProvider.notifier);
    final changes = ref.read(appointmentChangesProvider);
    await press(
      () async {
        final answer = await ref
            .read(appointmentsRepositoryProvider)
            .checkIn(code, commandId: newId(), whom: whom);
        if (!mounted) return;
        if (answer.arrived.isEmpty) {
          _choose = answer.choose;
          _arrived
            ..clear()
            ..addAll([for (final one in answer.choose) one.id]);
          _step = _Step.who;
          return;
        }
        answer.arrived.forEach(changes.readAgain);
        messages.say(
          Message(words.patientAppCheckInDone, tone: ShifaSnackbarTone.success),
        );
        // Back to the turn this was opened from, or to who came instead.
        if (answer.arrived.contains(widget.id)) {
          goBack(context, fallback: Routes.turn(widget.id));
        } else {
          context.go(Routes.turn(answer.arrived.first));
        }
      },
      onError: (error) {
        if (error is! RefusedError || error is TooManyError) {
          // The camera would send the same code again and again.
          if (_step == _Step.scan) {
            _typed.text = _plain(code);
            _step = _Step.type;
          }
          return false;
        }
        _refused = error;
        _step = _Step.refused;
        return true;
      },
    );
  }

  /// The four letters and digits of what the screen's QR says.
  static String _plain(String code) => code.split('-').last;

  void _typedDone() {
    final code = _typed.text.trim();
    if (code.length != CheckInScreen.codeLength) {
      setState(() => _short = true);
      return;
    }
    unawaited(_send(code));
  }

  void _problem(bool denied) {
    if (!mounted) return;
    setState(() {
      _forGood = _forGood || (_denied && denied && _asked);
      _denied = denied;
      _step = _Step.camera;
    });
  }

  /// «اسمح بالكاميرا» was pressed.
  bool _asked = false;

  void _allow() {
    if (_forGood) {
      unawaited(ref.read(phoneProvider).openSettings());
      _forGood = false;
      _asked = false;
    } else {
      _asked = true;
    }
    _to(_Step.scan);
  }

  @override
  Widget build(BuildContext context) => switch (_step) {
    _Step.scan => _scan(),
    _Step.camera => _camera(),
    _Step.type => _type(),
    _Step.who => _who(),
    _Step.refused => CheckInRefused(_refused, onAgain: () => _to(_Step.scan)),
  };

  Widget _scan() {
    final words = context.words;
    return Column(
      children: [
        ShifaAppBar(
          title: words.patientAppCheckInTitle,
          backLabel: words.patientAppBack,
          onBack: () => goBack(context),
        ),
        Expanded(
          child: Semantics(
            label: words.patientAppCheckInScanner,
            child: ShifaScanFrame(
              child: ref.watch(scannerProvider)(
                onCode: (code) => unawaited(_send(code)),
                onProblem: _problem,
              ),
            ),
          ),
        ),
        PageFoot(
          children: [
            Say(words.patientAppCheckInAim, centred: true),
            MainButton.light(
              words.patientAppCheckInCannot,
              () => _to(_Step.type),
              busy: busy,
            ),
          ],
        ),
      ],
    );
  }

  Widget _camera() {
    final words = context.words;
    return AppPage(
      title: words.patientAppCheckInTitle,
      children: [
        ShifaEmptyState(
          glyph: ShifaGlyphs.scan,
          title: _denied
              ? words.patientAppCameraTitle
              : words.patientAppCameraNoneTitle,
          text: words.patientAppCameraText,
          action: Stacked(
            gap: context.shifa.spacing.space2,
            children: [
              if (_denied) MainButton(words.patientAppCameraAllow, _allow),
              MainButton.second(
                words.patientAppTypeCode,
                () => _to(_Step.type),
              ),
            ],
          ),
        ),
      ],
    );
  }

  Widget _type() {
    final words = context.words;
    return AppPage(
      title: words.patientAppCheckInTitle,
      onBack: () => _to(_Step.scan),
      foot: [MainButton(words.patientAppCheckInDo, _typedDone, busy: busy)],
      children: [
        Say(words.patientAppCheckInTypeText),
        ShifaTextField(
          label: words.patientAppCheckInCode,
          controller: _typed,
          leftToRight: true,
          autofocus: true,
          // Latin letters and digits, as on the clinic's screen.
          keyboardType: TextInputType.visiblePassword,
          textInputAction: TextInputAction.done,
          inputFormatters: const [_CodeFormatter()],
          error: _short
              ? words.patientAppCheckInCodeShort(
                  count: ltr('${CheckInScreen.codeLength}'),
                )
              : null,
          onChanged: (_) {
            if (_short) setState(() => _short = false);
          },
          onSubmitted: (_) => _typedDone(),
        ),
      ],
    );
  }

  Widget _who() {
    final words = context.words;
    final now = ref.read(nowProvider)();
    return AppPage(
      title: words.patientAppCheckInTitle,
      onBack: () => _to(_Step.scan),
      foot: [
        MainButton(
          words.patientAppCheckInDo,
          _arrived.isEmpty
              ? null
              : () => unawaited(_send(_code, whom: _arrived.toList())),
          busy: busy,
        ),
      ],
      children: [
        Say(words.patientAppCheckInWho(count: _choose.length)),
        ShifaCard(
          child: Stacked(
            children: [
              for (final one in _choose)
                ShifaCheckbox(
                  label: [
                    one.givenName,
                    switch (one.number) {
                      null => words.at(one.startsAt, now),
                      final number => words.patientAppTurnNumber(
                        number: ltr('${number.number}'),
                      ),
                    },
                    one.doctor.name,
                  ].join(' · '),
                  value: _arrived.contains(one.id),
                  onChanged: (yes) => setState(
                    () => yes ? _arrived.add(one.id) : _arrived.remove(one.id),
                  ),
                ),
            ],
          ),
        ),
      ],
    );
  }
}

/// Capitals and Western digits, no more than a code has.
class _CodeFormatter extends TextInputFormatter {
  const new();

  @override
  TextEditingValue formatEditUpdate(TextEditingValue old, TextEditingValue to) {
    final text = to.text.toUpperCase().replaceAll(RegExp('[^A-Z0-9]'), '');
    if (text.length > CheckInScreen.codeLength) return old;
    return TextEditingValue(
      text: text,
      selection: TextSelection.collapsed(offset: text.length),
    );
  }
}
