// coverage:ignore-file
// GENERATED CODE - DO NOT MODIFY BY HAND
// ignore_for_file: type=lint, unused_import, invalid_annotation_target, unnecessary_import

import 'package:json_annotation/json_annotation.dart';

import 'consent_parts.dart';
import 'consent_text_source.dart';

part 'consent_words.g.dart';

@JsonSerializable()
class ConsentWords {
  const ConsentWords({
    required this.parts,
    required this.source,
    required this.statement,
    required this.title,
    required this.version,
  });

  factory ConsentWords.fromJson(Map<String, Object?> json) =>
      _$ConsentWordsFromJson(json);

  final ConsentParts parts;
  final ConsentTextSource source;
  final String statement;
  final String title;
  final String version;

  Map<String, Object?> toJson() => _$ConsentWordsToJson(this);
}
