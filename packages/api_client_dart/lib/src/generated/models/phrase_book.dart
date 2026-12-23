// coverage:ignore-file
// GENERATED CODE - DO NOT MODIFY BY HAND
// ignore_for_file: type=lint, unused_import, invalid_annotation_target, unnecessary_import

import 'package:json_annotation/json_annotation.dart';

import 'phrase_section.dart';

part 'phrase_book.g.dart';

@JsonSerializable()
class PhraseBook {
  const PhraseBook({required this.listVersion, required this.sections});

  factory PhraseBook.fromJson(Map<String, Object?> json) =>
      _$PhraseBookFromJson(json);

  @JsonKey(includeIfNull: true)
  final String? listVersion;
  final List<PhraseSection> sections;

  Map<String, Object?> toJson() => _$PhraseBookToJson(this);
}
