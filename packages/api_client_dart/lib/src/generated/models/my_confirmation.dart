// coverage:ignore-file
// GENERATED CODE - DO NOT MODIFY BY HAND
// ignore_for_file: type=lint, unused_import, invalid_annotation_target, unnecessary_import

import 'package:json_annotation/json_annotation.dart';

part 'my_confirmation.g.dart';

@JsonSerializable()
class MyConfirmation {
  const MyConfirmation({required this.at});

  factory MyConfirmation.fromJson(Map<String, Object?> json) =>
      _$MyConfirmationFromJson(json);

  final DateTime at;

  Map<String, Object?> toJson() => _$MyConfirmationToJson(this);
}
