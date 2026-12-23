// GENERATED CODE - DO NOT MODIFY BY HAND

part of 'favourite_drug.dart';

// **************************************************************************
// JsonSerializableGenerator
// **************************************************************************

FavouriteDrug _$FavouriteDrugFromJson(Map<String, dynamic> json) =>
    FavouriteDrug(
      dose: json['dose'] == null
          ? null
          : Dose.fromJson(json['dose'] as Map<String, dynamic>),
      drug: Drug.fromJson(json['drug'] as Map<String, dynamic>),
    );

Map<String, dynamic> _$FavouriteDrugToJson(FavouriteDrug instance) =>
    <String, dynamic>{'dose': instance.dose, 'drug': instance.drug};
