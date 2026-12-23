// coverage:ignore-file
// GENERATED CODE - DO NOT MODIFY BY HAND
// ignore_for_file: type=lint, unused_import, invalid_annotation_target, unnecessary_import

import 'package:json_annotation/json_annotation.dart';

import 'document_number.dart';

part 'document_ref.g.dart';

@JsonSerializable()
class DocumentRef {
  const DocumentRef({required this.id, required this.number});

  factory DocumentRef.fromJson(Map<String, Object?> json) =>
      _$DocumentRefFromJson(json);

  final String id;
  final DocumentNumber number;

  Map<String, Object?> toJson() => _$DocumentRefToJson(this);
}
