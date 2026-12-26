import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:patient_app/src/app/session.dart';

/// Whom the next booking is for, when «احجز له» was pressed; null for a
/// choice.
final bookForProvider = NotifierProvider<BookFor, String?>(BookFor.new);

/// See [bookForProvider].
class BookFor extends Notifier<String?> {
  @override
  String? build() {
    ref.watch(sessionProvider);
    return null;
  }

  /// The person [id], from now on.
  void person(String? id) {
    if (ref.mounted) state = id;
  }
}
