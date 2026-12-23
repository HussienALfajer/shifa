// coverage:ignore-file
// GENERATED CODE - DO NOT MODIFY BY HAND
// ignore_for_file: type=lint, unused_import, invalid_annotation_target, unnecessary_import

import 'package:json_annotation/json_annotation.dart';

part 'platform_phrase.g.dart';

@JsonSerializable()
class PlatformPhrase {
  const PlatformPhrase({
    required this.hidden,
    required this.id,
    required this.text,
  });

  factory PlatformPhrase.fromJson(Map<String, Object?> json) =>
      _$PlatformPhraseFromJson(json);

  final bool hidden;
  final String id;
  final String text;

  Map<String, Object?> toJson() => _$PlatformPhraseToJson(this);
}
