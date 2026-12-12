// coverage:ignore-file
// GENERATED CODE - DO NOT MODIFY BY HAND
// ignore_for_file: type=lint, unused_import, invalid_annotation_target, unnecessary_import

import 'package:json_annotation/json_annotation.dart';

part 'print_copy.g.dart';

@JsonSerializable()
class PrintCopy {
  const PrintCopy({required this.printedAt});

  factory PrintCopy.fromJson(Map<String, Object?> json) =>
      _$PrintCopyFromJson(json);

  final DateTime printedAt;

  Map<String, Object?> toJson() => _$PrintCopyToJson(this);
}
