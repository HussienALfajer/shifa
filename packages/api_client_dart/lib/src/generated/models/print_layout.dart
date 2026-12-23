// coverage:ignore-file
// GENERATED CODE - DO NOT MODIFY BY HAND
// ignore_for_file: type=lint, unused_import, invalid_annotation_target, unnecessary_import

import 'package:json_annotation/json_annotation.dart';

import 'print_header.dart';
import 'print_logo_place.dart';
import 'print_paper.dart';
import 'print_text_size.dart';

part 'print_layout.g.dart';

@JsonSerializable()
class PrintLayout {
  const PrintLayout({
    required this.bottomMm,
    required this.fileNumber,
    required this.header,
    required this.logo,
    required this.paper,
    required this.text,
    required this.topMm,
  });

  factory PrintLayout.fromJson(Map<String, Object?> json) =>
      _$PrintLayoutFromJson(json);

  final int bottomMm;
  final bool fileNumber;
  final PrintHeader header;
  final PrintLogoPlace logo;
  final PrintPaper paper;
  final PrintTextSize text;
  final int topMm;

  Map<String, Object?> toJson() => _$PrintLayoutToJson(this);
}
