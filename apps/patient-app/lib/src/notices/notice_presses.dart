import 'dart:async';

import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:patient_app/src/api/notice_tag.dart';
import 'package:patient_app/src/api/notice_tray.dart';
import 'package:patient_app/src/api/push.dart';
import 'package:patient_app/src/app/app_gate.dart';
import 'package:patient_app/src/app/appointment_changes.dart';
import 'package:patient_app/src/app/appointments.dart';
import 'package:patient_app/src/app/providers.dart';
import 'package:patient_app/src/app/session.dart';
import 'package:patient_app/src/app/this_phone.dart';
import 'package:patient_app/src/notices/notices.dart';
import 'package:patient_app/src/screens/appointments/appointment_words.dart';

/// Does what the buttons of a notification ask.
final noticePressesProvider = Provider<NoticePresses>(NoticePresses.new);

/// See [noticePressesProvider]: «تأكيد» and «إلغاء» of a reminder, without
/// opening the app, and «تراجع» for ten seconds (criterion 19).
class NoticePresses {
  /// Reads what it needs from [_ref].
  new(this._ref);

  final Ref _ref;

  /// How long «تراجع» stands.
  static const undoFor = Duration(seconds: 10);

  /// The cancellation that counts down now, of all that do in this process.
  static String? _counting;

  /// The appointments whose cancellation counts down, each by its command: a
  /// second press asks for nothing more. Of the process, as every press comes
  /// in a container of its own.
  static final _cancelling = <String, String>{};

  NoticeTray get _tray => _ref.read(noticeTrayProvider);
  AppointmentChanges get _changes => _ref.read(appointmentChangesProvider);

  /// The button [act] of the notice [about] was pressed. [command] names what
  /// comes of it, so that it is asked for once whoever does it.
  Future<void> pressed(String act, Push about, String command) async {
    if (_ref.read(sessionProvider) != SessionState.open) return;
    final id = about.appointmentId;
    final updatedAt = about.updatedAt;
    if (id == null || updatedAt == null) return;
    switch (act) {
      case 'confirm':
        final came = await _changes.add(
          Change.confirm,
          id: id,
          personId: about.data['personId'],
          updatedAt: updatedAt,
          commandId: command,
        );
        await _say(Change.confirm, came, about);
      case 'cancel':
        await _cancel(id, updatedAt, about, command);
      case 'undo':
        await _undo(about);
    }
  }

  Future<void> _cancel(
    String id,
    DateTime updatedAt,
    Push about,
    String command,
  ) async {
    if (_cancelling.containsKey(id)) return;
    _cancelling[id] = command;
    try {
      // Also one that waits for a connection, or that the app asked for.
      if (await _changes.waits(Change.cancel, id)) return;
      await _countDown(id, updatedAt, about, command);
    } finally {
      if (_cancelling[id] == command) _cancelling.remove(id);
    }
  }

  Future<void> _countDown(
    String id,
    DateTime updatedAt,
    Push about,
    String command,
  ) async {
    final words = Notices.words;
    _counting = command;
    await _tray.count(
      Notice(
        title: words.patientAppNoticeCancelling(
          named: _named(about),
          name: _name(about),
          seconds: words.patientAppSeconds(count: undoFor.inSeconds),
        ),
        text: about.text ?? '',
        about: Push({...about.data, 'command': command}),
        buttons: [NoticeButton(words.patientAppUndo, 'undo')],
        quiet: true,
        stays: true,
      ),
    );
    await _tray.remove(NoticeTag.of(about));
    await _changes.add(
      Change.cancel,
      id: id,
      personId: about.data['personId'],
      updatedAt: updatedAt,
      commandId: command,
      undoFor: undoFor,
    );
    // A little more, so that the queue finds it due.
    await Future<void>.delayed(undoFor + const Duration(milliseconds: 300));
    final came = await _changes.finish(command);
    if (_counting == command) {
      _counting = null;
      await _tray.uncount();
    }
    if (came != null) await _say(Change.cancel, came, about);
  }

  Future<void> _undo(Push about) async {
    final command = about.data['command'];
    final id = about.appointmentId!;
    if (command == null || !await _changes.takeBackCommand(command)) return;
    // «تراجع» means that it stays, however often it was asked for.
    await _changes.takeBackAll(Change.cancel, id);
    if (_cancelling[id] == command) _cancelling.remove(id);
    if (_counting == command) _counting = null;
    await _tray.uncount();
    await _tray.show(
      Notice(
        title: about.title ?? '',
        text: about.text ?? '',
        about: Push({...about.data}..remove('command')),
        buttons: Notices.reminderButtons,
        lasts: _left(about),
        quiet: true,
      ),
    );
  }

  /// What came of it, in place of what was pressed.
  Future<void> _say(Change change, Changed came, Push about) async {
    final words = Notices.words;
    final named = _named(about);
    final name = _name(about);
    final confirm = change == Change.confirm;
    final (title, text) = switch (came) {
      ChangeDone() when confirm => (
        words.patientAppNoticeConfirmed(named: named, name: name),
        about.text,
      ),
      ChangeDone() => (
        words.patientAppNoticeCancelled(named: named, name: name),
        about.text,
      ),
      ChangeWaits() when confirm => (
        words.patientAppNoticeConfirmWaits(named: named, name: name),
        about.text,
      ),
      ChangeWaits() => (
        words.patientAppNoticeCancelWaits(named: named, name: name),
        about.text,
      ),
      ChangeRefused(:final code) => words.refusalWords(change, code),
    };
    final again = came is ChangeDone && !confirm;
    if (_ref.read(sessionProvider) != SessionState.open) return;
    await _tray.show(
      Notice(
        title: title,
        text: text ?? '',
        about: Push({
          ...about.data,
          if (again) ...await _doctorOf(about.appointmentId!),
        }),
        lasts: _left(about),
        buttons: [
          if (again)
            NoticeButton.open(words.patientAppNoticeBookAgain)
          else if (came is ChangeRefused)
            NoticeButton.open(words.patientAppOpenAppointment),
        ],
        quiet: came is! ChangeRefused,
      ),
    );
  }

  /// What is left of the time the notice was to stand.
  Duration? _left(Push about) => Notices.lastsUntil(
    DateTime.tryParse(about.data['until'] ?? ''),
    _ref.read(nowProvider)(),
  );

  /// The doctor it was with, to book again; the search without one.
  Future<Map<String, String>> _doctorOf(String id) async {
    final store = _ref.read(appGateProvider).store;
    final item = store == null ? null : await keptAppointment(store, id);
    return switch ((item?.place.clinicAddress, item?.doctor.slug)) {
      (final address?, final slug?) => {
        'again': 'yes',
        'clinic': address,
        'doctor': slug,
        'branch': ?item!.place.branchSlug,
      },
      _ => const {'again': 'yes'},
    };
  }

  static String _name(Push about) => about.data['name'] ?? '';

  static String _named(Push about) => _name(about).isEmpty ? 'no' : 'yes';
}
