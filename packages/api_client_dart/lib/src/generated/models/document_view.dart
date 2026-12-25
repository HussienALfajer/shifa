// coverage:ignore-file
// GENERATED CODE - DO NOT MODIFY BY HAND
// ignore_for_file: type=lint, unused_import, invalid_annotation_target, unnecessary_import

import 'package:json_annotation/json_annotation.dart';

import 'document_head.dart';
import 'document_print.dart';
import 'page_data.dart';
import 'page_images.dart';
import 'release.dart';

part 'document_view.g.dart';

@JsonSerializable()
class DocumentView {
  const DocumentView({
    required this.document,
    required this.images,
    required this.medicationsAdded,
    required this.page,
    required this.patientId,
    required this.prints,
    required this.release,
    required this.visitId,
  });

  factory DocumentView.fromJson(Map<String, Object?> json) =>
      _$DocumentViewFromJson(json);

  final DocumentHead document;
  @JsonKey(includeIfNull: true)
  final PageImages? images;
  final List<String> medicationsAdded;
  final PageData page;
  final String patientId;
  final List<DocumentPrint> prints;
  final Release release;
  @JsonKey(includeIfNull: true)
  final String? visitId;

  Map<String, Object?> toJson() => _$DocumentViewToJson(this);
}
