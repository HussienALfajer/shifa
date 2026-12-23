// coverage:ignore-file
// GENERATED CODE - DO NOT MODIFY BY HAND
// ignore_for_file: type=lint, unused_import, invalid_annotation_target, unnecessary_import

import 'package:json_annotation/json_annotation.dart';

part 'addendum_author.g.dart';

@JsonSerializable()
class AddendumAuthor {
  const AddendumAuthor({required this.memberId, required this.name});

  factory AddendumAuthor.fromJson(Map<String, Object?> json) =>
      _$AddendumAuthorFromJson(json);

  final String memberId;
  final String name;

  Map<String, Object?> toJson() => _$AddendumAuthorToJson(this);
}
