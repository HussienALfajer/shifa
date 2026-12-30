// coverage:ignore-file
// GENERATED CODE - DO NOT MODIFY BY HAND
// ignore_for_file: type=lint, unused_import, invalid_annotation_target, unnecessary_import

import 'package:json_annotation/json_annotation.dart';

import 'consent_kind_texts.dart';

part 'consent_texts.g.dart';

@JsonSerializable()
class ConsentTexts {
  const ConsentTexts({required this.kinds, required this.mayWrite});

  factory ConsentTexts.fromJson(Map<String, Object?> json) =>
      _$ConsentTextsFromJson(json);

  final List<ConsentKindTexts> kinds;
  final bool mayWrite;

  Map<String, Object?> toJson() => _$ConsentTextsToJson(this);
}
