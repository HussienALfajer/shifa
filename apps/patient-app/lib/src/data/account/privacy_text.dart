import 'package:api_client_dart/api_client_dart.dart' as api;
import 'package:flutter/foundation.dart';

/// The privacy text in force.
@immutable
class PrivacyTextNow {
  /// The text of [version].
  const new({
    required this.version,
    required this.date,
    required this.sections,
    required this.changes,
  });

  /// From the server's model.
  factory of(api.PrivacyText text) => PrivacyTextNow(
    version: text.version,
    date: DateTime.parse('${text.date}T00:00:00Z'),
    sections: [
      for (final section in text.sections) (section.title, section.paragraphs),
    ],
    changes: text.changes,
  );

  /// Agreed to by its number.
  final int version;

  /// Since when; only its date is meant.
  final DateTime date;

  /// A heading and its paragraphs.
  final List<(String, List<String>)> sections;

  /// What changed since the version before.
  final List<String> changes;
}
