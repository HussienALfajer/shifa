import 'package:flutter/foundation.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:shifa_ui/shifa_ui.dart';

/// A short message at the bottom of the screen the patient sees next.
@immutable
class Message {
  /// Says [text].
  const new(
    this.text, {
    this.tone = ShifaSnackbarTone.neutral,
    this.actionLabel,
    this.onAction,
    this.duration = const Duration(seconds: 4),
  });

  /// The words.
  final String text;

  /// What they report.
  final ShifaSnackbarTone tone;

  /// «تراجع».
  final String? actionLabel;

  /// What it does.
  final VoidCallback? onAction;

  /// How long it stays; an error stays until it is closed.
  final Duration duration;
}

/// The last message said. The screen that is open shows it, also when the one
/// that said it has just closed.
final messageProvider = NotifierProvider<Messages, Message?>(Messages.new);

/// See [messageProvider].
class Messages extends Notifier<Message?> {
  @override
  Message? build() => null;

  // The same words twice are two messages.
  @override
  bool updateShouldNotify(Message? previous, Message? next) => next != null;

  /// Says [message].
  void say(Message message) {
    // What was asked may answer after the app has ended.
    if (ref.mounted) state = message;
  }
}
