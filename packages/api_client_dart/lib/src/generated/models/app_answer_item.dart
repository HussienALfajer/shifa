// coverage:ignore-file
// GENERATED CODE - DO NOT MODIFY BY HAND
// ignore_for_file: type=lint, unused_import, invalid_annotation_target, unnecessary_import

import 'package:json_annotation/json_annotation.dart';

import 'tooth_number.dart';

part 'app_answer_item.g.dart';

@JsonSerializable()
class AppAnswerItem {
  const AppAnswerItem({
    required this.id,
    required this.name,
    required this.teeth,
  });

  factory AppAnswerItem.fromJson(Map<String, Object?> json) =>
      _$AppAnswerItemFromJson(json);

  final String id;
  final String name;
  final List<ToothNumber> teeth;

  Map<String, Object?> toJson() => _$AppAnswerItemToJson(this);
}
