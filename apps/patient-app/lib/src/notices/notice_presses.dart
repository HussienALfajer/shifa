import 'dart:async';

import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:patient_app/src/api/notice_tray.dart';
import 'package:patient_app/src/api/push.dart';
import 'package:patient_app/src/app/app_gate.dart';
import 'package:patient_app/src/app/appointment_changes.dart';
import 'package:patient_app/src/app/appointments.dart';
import 'package:patient_app/src/app/routes.dart';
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
    final words = Notices.words;
    _counting = command;
    await _tray.count(
      Notice(
        tag: command,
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
    if (about.messageId case final tag?) await _tray.remove(tag);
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
    if (command == null || !await _changes.takeBackCommand(command)) return;
    if (_counting == command) _counting = null;
    await _tray.uncount();
    final tag = about.messageId;
    if (tag == null) return;
    await _tray.show(
      Notice(
        tag: tag,
        title: about.title ?? '',
        text: about.text ?? '',
        about: Push({...about.data}..remove('command')),
        buttons: Notices.reminderButtons,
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
    await _tray.show(
      Notice(
        tag: about.messageId ?? about.appointmentId!,
        title: title,
        text: text ?? '',
        about: Push({
          ...about.data,
          if (again) 'to': await _doctorOf(about.appointmentId!),
        }),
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

  /// The doctor's page, to book again; the search without one.
  Future<String> _doctorOf(String id) async {
    final store = _ref.read(appGateProvider).store;
    final item = store == null ? null : await keptAppointment(store, id);
    return switch ((item?.place.clinicAddress, item?.doctor.slug)) {
      (final address?, final slug?) => Routes.doctor(
        address,
        slug,
        branch: item!.place.branchSlug,
      ),
      _ => Routes.search,
    };
  }

  static String _name(Push about) => about.data['name'] ?? '';

  static String _named(Push about) => _name(about).isEmpty ? 'no' : 'yes';
}
